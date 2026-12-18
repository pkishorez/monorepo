import {
  existsSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { NodeServices } from '@effect/platform-node';
import { Effect, Fiber } from 'effect';
import { TestClock } from 'effect/testing';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { ShotEvent, ShotSize } from '../contract/index.js';
import { takeShots } from '../real/take.js';
import type { TakeOptions } from '../real/take.js';
import { TabLost } from '../real/tab.js';
import type { Tab, Tabs } from '../real/tab.js';

const IDS = [
  'opens',
  'opens/signs-in',
  'opens/signs-in/signs-out',
  'opens/gives-up',
  'opens-offline',
];

const listed = (ids: ReadonlyArray<string>) =>
  ids.map((id) => ({
    id,
    name: id,
    depth: id.split('/').length - 1,
    parent: null,
    actor: 'App',
  }));

type Play = Tab['play'];

const played: Play = (id) =>
  Effect.succeed({ id, ok: true, stories: [], failure: null });

const failing = (id: string, reason: string) =>
  Effect.succeed({
    id,
    ok: false,
    stories: [],
    failure: { story: id, step: null, reason, address: null },
  });

const opening = (play: Play = played, ids: ReadonlyArray<string> = IDS) => {
  const opened: Array<ShotSize> = [];
  let dropped = 0;
  let open = 0;
  let most = 0;
  const tabs: Tabs = {
    open: (size) =>
      Effect.acquireRelease(
        Effect.sync(() => {
          opened.push(size);
          most = Math.max(most, ++open);
          return {
            stories: Effect.succeed(listed(ids)),
            play: (id) => Effect.andThen(Effect.yieldNow, play(id)),
            settled: Effect.void,
            picture: Effect.succeed(new Uint8Array([1])),
            drop: Effect.sync(() => void dropped++),
          } satisfies Tab;
        }),
        () => Effect.sync(() => void open--),
      ),
  };
  return {
    tabs,
    opened,
    most: () => most,
    open: () => open,
    dropped: () => dropped,
  };
};

describe('takeShots', () => {
  let folder: string;
  beforeEach(() => {
    folder = mkdtempSync(path.join(tmpdir(), 'shots-'));
  });
  afterEach(() => rmSync(folder, { recursive: true, force: true }));

  const take = (options: Partial<TakeOptions> & Pick<TakeOptions, 'tabs'>) =>
    Effect.gen(function* () {
      const told: Array<ShotEvent> = [];
      yield* takeShots({
        atOnce: 3,
        folder,
        sizes: ['mobile'],
        story: undefined,
        alone: false,
        tell: (happened) => Effect.sync(() => void told.push(happened)),
        ...options,
      });
      return {
        listed: told.flatMap((one) =>
          one._tag === 'Listed' ? one.stories.map(({ id }) => id) : [],
        ),
        pictures: told.filter(({ _tag }) => _tag === 'Taken').length,
        missed: told.flatMap((one) =>
          one._tag === 'Missed'
            ? [{ size: one.size, story: one.story, why: one.run.failure }]
            : [],
        ),
      };
    }).pipe(Effect.provide(NodeServices.layer));

  const files = () =>
    readdirSync(folder, { recursive: true, encoding: 'utf8' })
      .filter((file) => file.endsWith('.png'))
      .sort();

  it('saves every Story at every size, by its id', async () => {
    const { tabs, most, open } = opening();
    const taken = await Effect.runPromise(
      take({ tabs, sizes: ['mobile', 'desktop'] }),
    );
    expect(taken).toEqual({ listed: IDS, pictures: 10, missed: [] });
    expect(files()).toEqual(
      ['mobile', 'desktop']
        .flatMap((size) => IDS.map((id) => `${size}/${id}.png`))
        .sort(),
    );
    expect(most()).toBe(3);
    expect(open()).toBe(0);
  });

  it('opens as many tabs at once as asked', async () => {
    const { tabs, most } = opening();
    await Effect.runPromise(take({ tabs, atOnce: 2 }));
    expect(most()).toBe(2);
  });

  it('takes one Story and the ones after it', async () => {
    const { tabs } = opening();
    await Effect.runPromise(take({ tabs, story: 'signs-in' }));
    expect(files()).toEqual([
      'mobile/opens/signs-in.png',
      'mobile/opens/signs-in/signs-out.png',
    ]);
  });

  it('takes one Story alone', async () => {
    const { tabs } = opening();
    await Effect.runPromise(
      take({ tabs, story: 'opens/signs-in', alone: true }),
    );
    expect(files()).toEqual(['mobile/opens/signs-in.png']);
  });

  it('refuses a Story no id has, and an app with none', async () => {
    const refusal = (options: Parameters<typeof take>[0]) =>
      Effect.runPromise(Effect.flip(take(options)));
    expect(
      (await refusal({ tabs: opening().tabs, story: 'sign' })).message,
    ).toBe('No Story is named sign.');
    expect(
      (await refusal({ tabs: opening(played, []).tabs })).message,
    ).toContain('no Stories');
  });

  it('says why a Story failed, saves no picture of it and goes on', async () => {
    const { tabs, dropped } = opening((id) =>
      id === 'opens/gives-up' ? failing(id, 'it did not hold') : played(id),
    );
    const old = path.join(folder, 'mobile/opens/gives-up.png');
    mkdirSync(path.dirname(old), { recursive: true });
    writeFileSync(old, 'old');
    const { pictures, missed } = await Effect.runPromise(take({ tabs }));
    expect(pictures).toBe(4);
    expect(missed).toEqual([
      {
        size: 'mobile',
        story: 'opens/gives-up',
        why: 'it did not hold (at opens/gives-up)',
      },
    ]);
    expect(existsSync(path.join(folder, 'mobile/opens/gives-up.png'))).toBe(
      false,
    );
    expect(dropped()).toBe(0);
  });

  it('goes on in a new tab when one is lost', async () => {
    const { tabs, dropped, open } = opening((id) =>
      id === 'opens'
        ? Effect.fail(new TabLost({ message: 'gone' }))
        : played(id),
    );
    const { pictures, missed } = await Effect.runPromise(take({ tabs }));
    expect(pictures).toBe(4);
    expect(missed).toEqual([{ size: 'mobile', story: 'opens', why: 'gone' }]);
    expect(dropped()).toBe(1);
    expect(open()).toBe(0);
  });

  it('gives a Story that never ends 10 seconds', async () => {
    const { tabs } = opening(() => Effect.never, ['opens']);
    const { missed } = await Effect.runPromise(
      Effect.gen(function* () {
        const taking = yield* Effect.forkChild(take({ tabs }));
        yield* TestClock.adjust('1 minute');
        return yield* Fiber.join(taking);
      }).pipe(Effect.provide(TestClock.layer()), Effect.scoped),
    );
    expect(missed.map(({ why }) => why)).toEqual([
      'not done within 10 seconds',
    ]);
  });
});
