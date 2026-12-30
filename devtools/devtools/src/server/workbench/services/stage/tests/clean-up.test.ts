import { existsSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { Effect } from 'effect';
import { expect, it } from 'vitest';
import { scenario } from '@kestack/workbench/scenario';
import type { Run } from '@kestack/workbench/scenario';
import type { Asked } from '../../../rpc/workbench/contract/index.js';
import { keep } from '../../instances/real/kept.js';
import { Instances } from '../../instances/contract/index.js';
import { inShop, makeShop } from '../../instances/tests/shop.js';
import { pretendPlayer } from '../../player/tests/pretend.js';
import { Scenarios } from '../../scenarios/contract/index.js';

const MAIN = { project: 'shop', worktree: 'main' };

const AUTH: Asked = { _tag: 'App', app: 'auth', way: 'fake' };

const LONGEST = { timeout: 10_000 };

const doing = (name: string, work: (run: Run) => Promise<unknown>) =>
  scenario({ name, about: name }, async (run) => {
    await work(run);
  });

const names = Effect.flatMap(Instances, ({ list }) =>
  Effect.map(list, (all) =>
    all.map(({ name, status }) => `${name} ${status}`).toSorted(),
  ),
);

const soon = (expected: ReadonlyArray<string>) =>
  Effect.gen(function* () {
    const instances = yield* Instances;
    const now = Effect.provideService(names, Instances, instances);
    yield* Effect.promise(() =>
      expect.poll(() => Effect.runPromise(now), LONGEST).toEqual(expected),
    );
  });

const play = (scenarios: ReadonlyArray<string>, how = {}) =>
  Effect.gen(function* () {
    const service = yield* Scenarios;
    const asked = yield* service.play({
      ...MAIN,
      scenarios,
      rebuild: false,
      ...how,
    });
    return asked.map(({ id }) => id);
  });

const played = (scenarios: ReadonlyArray<string>, how = {}) =>
  Effect.gen(function* () {
    yield* (yield* Scenarios).settle(yield* play(scenarios, how));
  });

const startAuth = Effect.gen(function* () {
  const instances = yield* Instances;
  yield* instances.start({
    ...MAIN,
    what: AUTH,
    takeOver: false,
    rebuild: false,
  });
  yield* instances.settle({ ...MAIN, name: 'auth-fake' });
});

const made = () => {
  const shop = makeShop();
  const player = pretendPlayer();
  const data = join(shop.main, 'auth-data');
  return { shop, player, data, options: { shop, player: player.layer } };
};

it('keeps an app for as long as one that uses it plays or waits, then deletes it and its data', async () => {
  const { player, data, options } = made();
  const found: Array<boolean> = [];
  const uses = (name: string) =>
    doing(name, async (run) => {
      await run.start('auth');
      found.push(existsSync(data));
      mkdirSync(data, { recursive: true });
    });
  await inShop(
    () =>
      Effect.gen(function* () {
        player.holds('scenarios', {
          a: uses('a'),
          b: uses('b'),
          c: uses('c'),
        });
        yield* played(['a', 'b', 'c'], { clean: true });
        yield* soon([]);
        expect(found).toEqual([false, true, true]);
        expect(existsSync(data)).toBe(false);
      }),
    options,
  );
}, 30_000);

it('never stops an app a person started, and one it had to start for them it only stops', async () => {
  const { player, data, options } = made();
  await inShop(
    () =>
      Effect.gen(function* () {
        player.holds('scenarios', {
          a: doing('a', (run) => run.start('auth', 'shop/api')),
        });
        yield* startAuth;
        mkdirSync(data);
        yield* played(['a']);
        yield* soon(['auth-fake Running']);
        yield* (yield* Instances).stop({ ...MAIN, what: AUTH });
        yield* played(['a']);
        yield* soon(['auth-fake Stopped']);
        expect(existsSync(data)).toBe(true);
      }),
    options,
  );
}, 30_000);

it('leaves data that was there before it, which another way of the app may use', async () => {
  const { player, data, options } = made();
  await inShop(
    () =>
      Effect.gen(function* () {
        player.holds('scenarios', {
          a: doing('a', (run) => run.start('auth')),
        });
        mkdirSync(data);
        yield* played(['a']);
        yield* soon([]);
        expect(existsSync(data)).toBe(true);
      }),
    options,
  );
}, 30_000);

it('lets nobody stop, restart or delete what a test uses, until it ends', async () => {
  const { player, options } = made();
  await inShop(
    () =>
      Effect.gen(function* () {
        let goOn = () => {};
        const waited = new Promise<void>((resolve) => {
          goOn = resolve;
        });
        player.holds('scenarios', {
          a: doing('a', async (run) => {
            await run.start('auth', 'shop/web');
            await run.browser('shop/web').catch(() => {});
            await waited;
          }),
        });
        const instances = yield* Instances;
        const auth = { ...MAIN, name: 'auth-fake' };
        yield* startAuth;
        const ids = yield* play(['a']);
        yield* Effect.promise(() =>
          expect
            .poll(() => Effect.runPromise(instances.browsers), LONGEST)
            .toHaveLength(1),
        );
        const [browser] = yield* instances.browsers;
        for (const [what, change] of Object.entries({
          stop: instances.stop({ ...MAIN, what: AUTH }),
          'stop all': instances.stop({ ...MAIN, what: { _tag: 'All' } }),
          restart: startAuth,
          delete: instances.remove(auth),
          'close its browser': instances.closeBrowser(browser?.id ?? ''),
        }))
          expect(yield* Effect.map(Effect.flip(change), String), what).toMatch(
            'Tests are using',
          );
        yield* soon(['auth-fake Running', 'shop-web Running']);
        goOn();
        yield* (yield* Scenarios).settle(ids);
        yield* soon(['auth-fake Running']);
        yield* instances.stop({ ...MAIN, what: AUTH });
        yield* soon(['auth-fake Stopped']);
      }),
    options,
  );
}, 30_000);

it('leaves nothing of one that fails or is stopped', async () => {
  const { player, options } = made();
  await inShop(
    () =>
      Effect.gen(function* () {
        const service = yield* Scenarios;
        player.holds('scenarios', {
          fails: doing('fails', async (run) => {
            await run.start('auth', 'shop/agent');
            throw new Error('not there');
          }),
          waits: doing('waits', async (run) => {
            await run.start('auth', 'shop/agent');
            await new Promise(() => {});
          }),
        });
        yield* played(['fails']);
        yield* soon([]);
        yield* play(['waits']);
        yield* soon(['auth-fake Running', 'shop-agent-1 Running']);
        yield* service.stop;
        yield* soon([]);
      }),
    options,
  );
}, 30_000);

it('hands what it opened to the person when asked to keep it open', async () => {
  const { player, options } = made();
  await inShop(
    () =>
      Effect.gen(function* () {
        const { list, browsers } = yield* Instances;
        player.holds('scenarios', {
          a: doing('a', async (run) => {
            await run.start('shop/agent', 'shop/web');
            await run.browser('shop/web');
          }),
        });
        yield* played(['a'], { keepOpen: true });
        yield* Effect.promise(() =>
          expect
            .poll(
              async () =>
                (await Effect.runPromise(list)).map(
                  ({ isForTests, usedBy }) => isForTests || usedBy.length > 0,
                ),
              LONGEST,
            )
            .toEqual([false, false]),
        );
        yield* soon(['shop-agent-1 Running', 'shop-web Running']);
        expect(yield* browsers).toHaveLength(1);
      }),
    options,
  );
}, 30_000);

it('clears what a DevTools that ended suddenly had started for one', async () => {
  const { shop, data, options } = made();
  await inShop(() => Effect.void, options);
  const record = { app: 'auth', way: 'fake', startedAt: 1 };
  mkdirSync(data);
  keep(shop.main, 'auth-fake', {
    ...record,
    tests: { usedBy: ['gone'], started: { isAdded: true, hadData: false } },
  });
  keep(shop.main, 'shop-api', {
    ...record,
    app: 'shop/api',
    way: 'default',
    tests: { usedBy: ['gone'], started: null },
  });
  await inShop(() => soon(['shop-api Stopped']), options);
  expect(existsSync(data)).toBe(false);
}, 30_000);
