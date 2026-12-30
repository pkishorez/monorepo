import { existsSync, mkdirSync, mkdtempSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import type { Scope } from 'effect';
import { expect, it } from 'vitest';
import { Addresses } from '../../addresses/contract/index.js';
import { pretendPlaywright } from '../../playwright/tests/pretend.js';
import { Browsers } from '../contract/index.js';
import { browsersLayer } from '../real/index.js';

const folder = mkdtempSync(join(tmpdir(), 'browsers-'));

const profiles = join(folder, 'browsers');

const asked = {
  folder,
  name: 'web.main.shop',
  kind: 'Chrome' as const,
  address: 'https://web.main.shop.kishore.computer',
  port: 20_001,
  scenario: null,
};

const withBrowsers = <A, E>(
  play: (
    pretended: ReturnType<typeof pretendPlaywright>,
  ) => Effect.Effect<A, E, Browsers | Scope.Scope>,
) => {
  const pretended = pretendPlaywright();
  return Effect.runPromise(
    play(pretended).pipe(
      Effect.scoped,
      Effect.provide(
        browsersLayer({ token: null }).pipe(
          Layer.provide(pretended.layer),
          Layer.provide(
            Layer.succeed(Addresses)({
              open: () => Effect.void,
              waitUntilOpen: () => Effect.void,
              certificate: Effect.succeed(null),
            }),
          ),
        ),
      ),
    ),
  );
};

const openOne = Effect.gen(function* () {
  const browsers = yield* Browsers;
  const { id } = yield* browsers.open(asked);
  yield* browsers.settle(id);
  return id;
});

const ids = Effect.flatMap(Browsers, ({ list }) =>
  Effect.map(list, (all) => all.map(({ id }) => id)),
);

it('names each browser by its number, and gives it a sign-in of its own', () =>
  withBrowsers(({ opened }) =>
    Effect.gen(function* () {
      yield* openOne;
      yield* openOne;
      expect(yield* ids).toEqual([
        'browser-1.web.main.shop',
        'browser-2.web.main.shop',
      ]);
      expect(opened.map((one) => one.asked)).toEqual([
        {
          kind: 'Chrome',
          program: '/Chrome',
          profile: join(profiles, '1'),
          url: 'https://web.main.shop.kishore.computer/?kabuki-session=browser-1.web.main.shop&devtools=workbench',
        },
        {
          kind: 'Chrome',
          program: '/Chrome',
          profile: join(profiles, '2'),
          url: 'https://web.main.shop.kishore.computer/?kabuki-session=browser-2.web.main.shop&devtools=workbench',
        },
      ]);
    }),
  ));

it('opens Safari with a sign-in that Chrome of the same number never sees', () =>
  withBrowsers(({ opened }) =>
    Effect.gen(function* () {
      const browsers = yield* Browsers;
      yield* browsers.close(yield* openOne);
      const safari = yield* browsers.open({ ...asked, kind: 'Safari' });
      yield* browsers.settle(safari.id);
      expect(safari).toMatchObject({
        id: 'browser-1.web.main.shop',
        kind: 'Safari',
        inspector: null,
      });
      expect(opened.map((one) => one.asked)).toMatchObject([
        { program: '/Chrome', profile: join(profiles, '1') },
        { program: '/Safari', profile: join(profiles, 'safari-1') },
      ]);
    }),
  ));

it('ends Chrome when closed, and gives its number to the next one', () =>
  withBrowsers(({ opened }) =>
    Effect.gen(function* () {
      const browsers = yield* Browsers;
      const first = yield* openOne;
      yield* openOne;
      yield* browsers.close(first);
      expect(opened.map(({ isOpen }) => isOpen)).toEqual([false, true]);
      expect(yield* ids).toEqual(['browser-2.web.main.shop']);
      expect(yield* openOne).toBe(first);
    }),
  ));

it('opens for a Scenario with nothing stored, and keeps what a person’s stored', () =>
  withBrowsers(() =>
    Effect.gen(function* () {
      const browsers = yield* Browsers;
      const stored = join(profiles, '1', 'cookies');
      const left = join(profiles, 'scenario-1', 'cookies');
      for (const each of [stored, left]) mkdirSync(each, { recursive: true });
      const { id } = yield* browsers.open({
        ...asked,
        scenario: 'shop/main/buy',
      });
      yield* browsers.settle(id);
      expect(existsSync(left)).toBe(false);
      yield* browsers.close(id);
      yield* openOne;
      expect(existsSync(stored)).toBe(true);
    }),
  ));

it('closes every browser of one Instance, and no other’s', () =>
  withBrowsers(() =>
    Effect.gen(function* () {
      const browsers = yield* Browsers;
      yield* openOne;
      yield* openOne;
      yield* browsers.open({
        ...asked,
        folder: `${folder}-docs`,
        name: 'docs.main.shop',
      });
      yield* browsers.closeAll(folder);
      expect(yield* ids).toEqual(['browser-1.docs.main.shop']);
    }),
  ));

it('gives no name twice, whichever Instance asks', () =>
  withBrowsers(() =>
    Effect.gen(function* () {
      const browsers = yield* Browsers;
      yield* openOne;
      yield* browsers.open({ ...asked, folder: `${folder}-google` });
      expect(yield* ids).toEqual([
        'browser-1.web.main.shop',
        'browser-2.web.main.shop',
      ]);
    }),
  ));

it('follows the address of its page, and says so when Chrome ends by itself', () =>
  withBrowsers(({ opened }) =>
    Effect.gen(function* () {
      const browsers = yield* Browsers;
      const id = yield* openOne;
      yield* opened[0]!.moved;
      expect(yield* browsers.list).toMatchObject([
        { status: 'Open', url: 'https://web/orders' },
      ]);
      yield* opened[0]?.crash ?? Effect.void;
      yield* Effect.sleep('20 millis');
      expect(yield* browsers.list).toMatchObject([
        { status: 'Failed', problem: 'Chrome closed by itself.' },
      ]);
      expect((yield* Effect.flip(browsers.page(id))).message).toContain(
        'is not open',
      );
      expect(yield* openOne).toBe(id);
      expect(yield* browsers.list).toMatchObject([{ status: 'Open' }]);
    }),
  ));

it('reloads every browser of one Instance', () =>
  withBrowsers(({ opened }) =>
    Effect.gen(function* () {
      const browsers = yield* Browsers;
      yield* openOne;
      yield* openOne;
      yield* browsers.reloadAll(`${folder}-docs`);
      expect(opened.map(({ acts }) => acts)).toEqual([[], []]);
      yield* browsers.reloadAll(folder);
      expect(opened.map(({ acts }) => acts)).toEqual([
        [{ _tag: 'Reloaded' }],
        [{ _tag: 'Reloaded' }],
      ]);
    }),
  ));

it('keeps what its pages said, from the time it opened', () =>
  withBrowsers(({ opened }) =>
    Effect.gen(function* () {
      const browsers = yield* Browsers;
      const said = '[page] https://web/orders\n[error] No stock\n';
      const id = yield* openOne;
      yield* opened[0]!.logged;
      expect(yield* browsers.log(id)).toEqual({ text: said, end: said.length });
      yield* browsers.close(id);
      yield* openOne;
      yield* opened[1]!.logged;
      expect((yield* browsers.log(id)).text).toBe(said);
    }),
  ));
