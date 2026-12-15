import { describe, expect, it } from 'vitest';

import type {
  Run,
  StoryShots,
} from '../../../../../server/rpc/shots/contract/index.js';
import { init, updates } from '../logic/updates.js';
import type { Model } from '../logic/shared/index.js';

const worked: Run = { steps: [], failure: null };
const failed: Run = { steps: [], failure: 'it did not hold' };

const taken = (id: string): StoryShots => ({
  id,
  name: id,
  depth: 0,
  runs: { mobile: worked, desktop: worked },
  pictures: { mobile: `${id}?at=1`, desktop: `${id}?at=1` },
});

const { model: empty } = init({
  root: '/repo',
  branch: null,
  path: 'app',
  name: 'app',
} as never) as { model: Model };

type Sent = {
  readonly _tag: keyof typeof updates;
  readonly [key: string]: any;
};

const play = (from: Partial<Model>, ...messages: ReadonlyArray<Sent>): Model =>
  messages.reduce<Model>(
    (model, message) => {
      const next = (updates[message._tag] as any)(message, {
        model,
        data: { looked: { status: 'initial', value: { _tag: 'Pending' } } },
      });
      return { ...model, ...next.model };
    },
    { ...empty, ...from },
  );

const happened = (event: object): Sent => ({ _tag: 'Happened', event });
const named = (id: string) => ({ id, name: id, depth: 0 });

describe('the pictures', () => {
  it('asks where the app runs the first time, and never again', () => {
    expect(play({}, { _tag: 'RunAsked', story: null })).toMatchObject({
      running: null,
      asking: { story: null },
    });
    expect(
      play(
        {},
        { _tag: 'RunAsked', story: null },
        { _tag: 'UrlTyped', url: 'http://localhost:5173' },
        { _tag: 'UrlChosen' },
      ),
    ).toMatchObject({
      asking: null,
      running: { story: null, url: 'http://localhost:5173' },
    });
    expect(
      play({ url: 'http://localhost:5173' }, { _tag: 'RunAsked', story: 'a' }),
    ).toMatchObject({ asking: null, running: { story: 'a' } });
  });

  it('lists a Story found only when its parent is played again, right under it', () => {
    const model = play(
      { url: 'http://localhost:1', stories: [taken('a'), taken('z')] },
      { _tag: 'RunAsked', story: 'a' },
      happened({ _tag: 'Listed', stories: [named('a'), named('a/new')] }),
    );
    expect(model.stories.map(({ id }) => id)).toEqual(['a', 'a/new', 'z']);
  });

  it.each(['my app', 'localhost:5173', 'http://localhost:'])(
    'does not run on %s, which is not an address',
    (url) => {
      expect(
        play(
          {},
          { _tag: 'RunAsked', story: null },
          { _tag: 'UrlTyped', url },
          { _tag: 'UrlChosen' },
        ).running,
      ).toBeNull();
    },
  );

  it('keeps the old pictures in place until each new one comes', () => {
    const model = play(
      { url: 'http://localhost:1', stories: [taken('a'), taken('gone')] },
      { _tag: 'RunAsked', story: null },
      happened({ _tag: 'Listed', stories: [named('a'), named('b')] }),
      happened({
        _tag: 'Taken',
        story: 'a',
        size: 'mobile',
        picture: 'a?at=2',
        run: worked,
      }),
    );
    expect(model.stories).toMatchObject([
      { id: 'a', pictures: { mobile: 'a?at=2', desktop: 'a?at=1' } },
      { id: 'b', pictures: { mobile: null, desktop: null } },
    ]);
    expect(model.running).toMatchObject({ of: 4 });
    expect(model.running?.waiting).toHaveLength(3);
  });

  it('changes only the Story taken again, leaving the others listed', () => {
    const model = play(
      { url: 'http://localhost:1', stories: [taken('a'), taken('b')] },
      { _tag: 'RunAsked', story: 'b' },
      happened({ _tag: 'Listed', stories: [named('b')] }),
      happened({ _tag: 'Missed', story: 'b', size: 'mobile', run: failed }),
      { _tag: 'RunEnded' },
    );
    expect(model.running).toBeNull();
    expect(model.stories).toEqual([
      taken('a'),
      {
        ...taken('b'),
        runs: { mobile: failed, desktop: worked },
        pictures: { mobile: null, desktop: 'b?at=1' },
      },
    ]);
  });

  it('starts one run at a time, and says why one was refused', () => {
    const running = play(
      { url: 'http://localhost:1' },
      { _tag: 'RunAsked', story: null },
      { _tag: 'RunAsked', story: 'a' },
    );
    expect(running.running?.story).toBeNull();
    expect(
      play(
        { url: 'http://localhost:1' },
        { _tag: 'RunAsked', story: null },
        { _tag: 'RunRefused', problem: 'Nothing answers.' },
      ),
    ).toMatchObject({ running: null, runProblem: 'Nothing answers.' });
  });
});
