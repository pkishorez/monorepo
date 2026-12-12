import { Deferred, Effect, Layer, Stream } from 'effect';
import type { Scope } from 'effect';
import { describe, expect, it } from 'vitest';
import { Runtime } from '@kestack/kabuki';
import { StoryRefused } from '../../../../server/rpc/session/contract/index.ts';
import type {
  ListedStory,
  Report,
} from '../../../../server/rpc/session/contract/index.ts';
import { KabukiSession } from '../../../../services/kabuki-session/contract/index.ts';
import { Stories } from '../index.ts';
import { hasStories, lastOf, rowsOf } from '../logic/shared/index.ts';

const ROOT = 'the-lamp-is-plugged-in';
const ON = `${ROOT}/is-switched-on`;
const BROKEN = `${ROOT}/is-broken`;

const listed: ReadonlyArray<ListedStory> = [
  {
    id: ROOT,
    name: 'The lamp is plugged in',
    depth: 0,
    parent: null,
    actor: 'Lamp',
  },
  { id: ON, name: 'is switched on', depth: 1, parent: ROOT, actor: 'Lamp' },
  { id: BROKEN, name: 'is broken', depth: 1, parent: ROOT, actor: 'Lamp' },
];

const plugged = {
  id: ROOT,
  name: 'The lamp is plugged in',
  steps: [],
  expect: 'held',
} as const;

const passed: Report = {
  id: ON,
  ok: true,
  stories: [
    plugged,
    {
      id: ON,
      name: 'is switched on',
      steps: [{ label: 'lights: Switched', ok: true }],
      expect: 'held',
    },
  ],
  failure: null,
};

const failed: Report = {
  id: BROKEN,
  ok: false,
  stories: [
    plugged,
    {
      id: BROKEN,
      name: 'is broken',
      steps: [
        {
          label: 'lights: Broke',
          ok: false,
          reason: 'lights has no control Broke',
        },
      ],
      expect: 'none',
    },
  ],
  failure: {
    story: BROKEN,
    step: 0,
    reason: 'lights has no control Broke',
    address: null,
  },
};

const settle = Effect.gen(function* () {
  for (let at = 0; at < 30; at++) yield* Effect.yieldNow;
});

const run = <A>(effect: Effect.Effect<A, never, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

const stories = (told: ReadonlyArray<ListedStory>) =>
  Effect.gen(function* () {
    const asked: Array<string> = [];
    const held = yield* Deferred.make<void>();
    const layer = Layer.succeed(KabukiSession)({
      history: () => Stream.never,
      step: () => Effect.die('Stories reads no Step'),
      look: () => Effect.die('Stories looks at no Instance'),
      preview: () => Effect.die('Stories previews nothing'),
      fork: () => Effect.die('Stories forks nothing'),
      send: () => Effect.die('Stories Sends no Message'),
      world: () => Stream.never,
      control: () => Effect.die('Stories runs no control'),
      stories: () => Effect.succeed(told),
      play: ({ id }) =>
        Effect.suspend(() => {
          asked.push(id);
          if (id === ON) return Effect.as(Deferred.await(held), passed);
          if (id === BROKEN) return Effect.succeed(failed);
          return Effect.fail(
            new StoryRefused({ id, reason: `No Story has the id ${id}` }),
          );
        }),
    });
    const app = yield* Runtime.scoped(Stories, { layer });
    yield* settle;
    const send = (message: unknown) =>
      Effect.andThen(
        Effect.sync(() => app.root.send(message as never)),
        settle,
      );
    const data = () => app.snapshot.root as never;
    const letGo = Effect.andThen(Deferred.succeed(held, undefined), settle);
    return { asked, send, data, letGo };
  });

describe('Stories', () => {
  it('lists only the openings at first, each row its name, depth and what may follow', () =>
    run(
      Effect.gen(function* () {
        const { data } = yield* stories(listed);
        expect(hasStories(data())).toBe(true);
        expect(rowsOf(data())).toEqual([
          {
            id: ROOT,
            name: 'The lamp is plugged in',
            sentence: 'The lamp is plugged in',
            depth: 0,
            mark: 'unplayed',
            last: false,
            next: 2,
            open: false,
          },
        ]);
        expect(lastOf(data())).toBeNull();
      }),
    ));

  it('opens and closes a branch without playing it, each row the sentence from the root', () =>
    run(
      Effect.gen(function* () {
        const { asked, send, data } = yield* stories(listed);
        yield* send({ _tag: 'Toggled', id: ROOT });
        expect(rowsOf(data())).toEqual([
          expect.objectContaining({ id: ROOT, open: true }),
          {
            id: ON,
            name: 'is switched on',
            sentence: 'The lamp is plugged in, then is switched on',
            depth: 1,
            mark: 'unplayed',
            last: false,
            next: 0,
            open: false,
          },
          expect.objectContaining({ id: BROKEN, depth: 1 }),
        ]);
        yield* send({ _tag: 'Toggled', id: ROOT });
        expect(rowsOf(data()).map(({ id }) => id)).toEqual([ROOT]);
        expect(asked).toEqual([]);
      }),
    ));

  it('opens the path to the Story chosen, every other branch closed', () =>
    run(
      Effect.gen(function* () {
        const { send, data } = yield* stories(listed);
        yield* send({ _tag: 'Chosen', id: BROKEN });
        expect(rowsOf(data()).map(({ id, open }) => [id, open])).toEqual([
          [ROOT, true],
          [ON, false],
          [BROKEN, true],
        ]);
      }),
    ));

  it('has none when the app has no Stories', () =>
    run(
      Effect.gen(function* () {
        const { data } = yield* stories([]);
        expect(hasStories(data())).toBe(false);
      }),
    ));

  it('plays one at a time, shows it playing, then marks it and keeps its report', () =>
    run(
      Effect.gen(function* () {
        const { asked, send, data, letGo } = yield* stories(listed);
        yield* send({ _tag: 'Chosen', id: ON });
        yield* send({ _tag: 'Chosen', id: BROKEN });
        expect(asked).toEqual([ON]);
        expect(rowsOf(data())[1]).toMatchObject({
          mark: 'playing',
          last: true,
        });
        expect(lastOf(data())).toMatchObject({ id: ON, playing: true });
        expect(lastOf(data())?.stories.map(({ name }) => name)).toEqual([
          'The lamp is plugged in',
          'is switched on',
        ]);

        yield* letGo;
        expect(rowsOf(data())[1]).toMatchObject({ mark: 'passed', last: true });
        expect(lastOf(data())).toEqual({
          id: ON,
          playing: false,
          ok: true,
          stories: [
            {
              id: ROOT,
              name: 'The lamp is plugged in',
              expect: 'held',
              mark: 'passed',
              steps: [],
            },
            {
              id: ON,
              name: 'is switched on',
              expect: 'held',
              mark: 'passed',
              steps: [{ label: 'lights: Switched', mark: 'passed' }],
            },
          ],
          reason: null,
        });

        yield* send({ _tag: 'Chosen', id: BROKEN });
        const rows = rowsOf(data());
        expect(rows.map(({ mark, last }) => [mark, last])).toEqual([
          ['unplayed', false],
          ['passed', false],
          ['failed', true],
        ]);
        expect(lastOf(data())?.stories[1]).toEqual({
          id: BROKEN,
          name: 'is broken',
          expect: 'none',
          mark: 'failed',
          steps: [
            {
              label: 'lights: Broke',
              mark: 'failed',
              reason: 'lights has no control Broke',
            },
          ],
        });
        expect(lastOf(data())?.reason).toBeNull();
        const detailed = () =>
          (data() as { readonly model: { readonly detailed: boolean } }).model
            .detailed;
        expect(detailed()).toBe(false);
        yield* send({ _tag: 'Detailed', on: true });
        expect(detailed()).toBe(true);
      }),
    ));

  it('shows why a Story could not be played', () =>
    run(
      Effect.gen(function* () {
        const { send, data } = yield* stories(listed);
        yield* send({ _tag: 'Chosen', id: 'gone' });
        expect(lastOf(data())).toEqual({
          id: 'gone',
          playing: false,
          ok: false,
          stories: [],
          reason: 'No Story has the id gone',
        });
      }),
    ));
});
