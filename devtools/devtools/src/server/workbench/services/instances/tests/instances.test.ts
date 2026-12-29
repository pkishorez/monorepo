import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Asked } from '../../../rpc/workbench/contract/index.js';
import { Browsers } from '../../browsers/contract/index.js';
import { Secrets } from '../../secrets/contract/index.js';
import { Instances } from '../contract/index.js';
import { git, inShop } from './shop.js';

const MAIN = { project: 'shop', worktree: 'main' };
const LOGIN = { project: 'shop', worktree: 'fix-login' };

const start = (what: Asked, at = MAIN, takeOver = false, rebuild = false) =>
  Effect.gen(function* () {
    const instances = yield* Instances;
    const started = yield* instances.start({
      ...at,
      what,
      takeOver,
      rebuild,
    });
    const names = started.map(({ name }) => name);
    yield* Effect.forEach(names, (name) => instances.settle({ ...at, name }));
    return names;
  });

const oneApp = (id: string, way = 'default'): Asked => ({
  _tag: 'App',
  app: id,
  way,
});

const statuses = Effect.flatMap(Instances, ({ list }) =>
  Effect.map(list, (all) =>
    Object.fromEntries(
      all.map(({ worktree, name, status }) => [`${worktree} ${name}`, status]),
    ),
  ),
);

const logSays = (name: string, words: string) =>
  Effect.gen(function* () {
    const { log } = yield* Instances;
    const printed = Effect.map(log({ ...MAIN, name }), ({ text }) => text);
    yield* Effect.promise(() =>
      expect.poll(() => Effect.runPromise(printed)).toContain(words),
    );
  });

describe('one app', () => {
  it('is built, then runs with its address and the others’, whether they run or not', () =>
    inShop(() =>
      Effect.gen(function* () {
        const { list } = yield* Instances;
        expect(yield* start(oneApp('shop/api'))).toEqual(['shop-api']);
        yield* logSays(
          'shop-api',
          'AUTH=https://auth.main.shop.kishore.computer AT=https://api.shop.main.shop.kishore.computer',
        );
        yield* logSays('shop-api', '$ echo built$KABUKI_DEVTOOLS_URL\nbuilt\n');
        yield* logSays(
          'shop-api',
          'DEVTOOLS=http://127.0.0.1:1 IN=api.shop.main.shop TOKEN=.',
        );
        expect(yield* list).toMatchObject([
          {
            status: 'Running',
            address: 'https://api.shop.main.shop.kishore.computer',
            placeName: 'api.shop.main.shop',
            uses: [
              { app: 'auth', url: 'https://auth.main.shop.kishore.computer' },
            ],
          },
        ]);
      }),
    ));

  it('is given the token of a DevTools that has one', () =>
    inShop(
      () =>
        Effect.gen(function* () {
          yield* start(oneApp('shop/api'));
          yield* logSays('shop-api', 'IN=api.shop.main.shop TOKEN=a-token.');
        }),
      'a-token',
    ));

  it('stays in the list with its log once stopped, and starts again', () =>
    inShop(() =>
      Effect.gen(function* () {
        const instances = yield* Instances;
        yield* start(oneApp('shop/api'));
        yield* instances.stop({ ...MAIN, what: { _tag: 'All' } });
        expect(yield* statuses).toEqual({ 'main shop-api': 'Stopped' });
        yield* logSays('shop-api', 'built');
        yield* start({ _tag: 'Instance', name: 'shop-api' });
        expect(yield* statuses).toEqual({ 'main shop-api': 'Running' });
      }),
    ));

  it(
    'is built again only once code changed, or when asked to',
    () =>
      inShop(({ main }) =>
        Effect.gen(function* () {
          const { log } = yield* Instances;
          const isBuilt = (rebuild = false) =>
            Effect.gen(function* () {
              yield* start(oneApp('shop/api'), MAIN, false, rebuild);
              const { text } = yield* log({ ...MAIN, name: 'shop-api' });
              return text.includes('$ echo built');
            });
          expect(yield* isBuilt()).toBe(true);
          expect(yield* isBuilt()).toBe(false);
          expect(yield* isBuilt(true)).toBe(true);
          writeFileSync(join(main, 'new.ts'), 'one');
          expect(yield* isBuilt()).toBe(true);
          expect(yield* isBuilt()).toBe(false);
          writeFileSync(join(main, 'new.ts'), 'two');
          yield* start(oneApp('shop/broken'));
          writeFileSync(join(main, 'new.ts'), 'one');
          expect(yield* isBuilt()).toBe(true);
        }),
      ),
    15_000,
  );

  it('is built again after a build that failed', () =>
    inShop(() =>
      Effect.gen(function* () {
        const { log } = yield* Instances;
        for (const _ of [1, 2]) {
          yield* start(oneApp('shop/broken'));
          const { text } = yield* log({ ...MAIN, name: 'shop-broken' });
          expect(text).toContain('$ echo no');
        }
      }),
    ));

  it('says why its build failed', () =>
    inShop(() =>
      Effect.gen(function* () {
        const { list } = yield* Instances;
        yield* start(oneApp('shop/broken'));
        expect(yield* list).toMatchObject([
          { status: 'Failed', problem: 'The build failed, with code 2.' },
        ]);
      }),
    ));

  it('refuses an app that is not there', () =>
    inShop(() =>
      Effect.gen(function* () {
        const refused = yield* Effect.flip(start(oneApp('shop/admin')));
        expect(refused.message).toContain('There is no app shop/admin');
      }),
    ));
});

describe('many Instances', () => {
  it('each have a number and a data folder of their own', () =>
    inShop(({ main }) =>
      Effect.gen(function* () {
        const instances = yield* Instances;
        yield* start(oneApp('shop/agent'));
        yield* start(oneApp('shop/agent'));
        const data = join(main, '.workbench', 'shop-agent-2', 'data');
        yield* logSays('shop-agent-2', data);
        yield* instances.remove({ ...MAIN, name: 'shop-agent-2' });
        expect(existsSync(data)).toBe(false);
        expect(yield* statuses).toEqual({ 'main shop-agent-1': 'Running' });
      }),
    ));

  it('share one build', () =>
    inShop(() =>
      Effect.gen(function* () {
        yield* start(oneApp('shop/agent'));
        yield* logSays('shop-agent-1', '$ echo built');
        yield* start(oneApp('shop/agent'));
        yield* logSays('shop-agent-2', 'Built already');
      }),
    ));
});

describe('ways', () => {
  it('needs its secrets, never shows them, and stops the way that ran', () =>
    inShop(() =>
      Effect.gen(function* () {
        const { apps } = yield* Instances;
        const secrets = yield* Secrets;
        yield* start(oneApp('auth', 'fake'));
        const refused = yield* Effect.flip(start(oneApp('auth', 'google')));
        expect(refused.message).toContain('auth needs GOOGLE_KEY');
        expect(yield* statuses).toEqual({ 'main auth-fake': 'Running' });
        yield* secrets.keep('shop', { GOOGLE_KEY: 'xyz' });
        expect((yield* apps(MAIN))[0]?.ways).toEqual([
          {
            name: 'fake',
            address: 'https://auth.main.shop.kishore.computer',
            isWebApp: false,
            hasBuild: false,
            missingSecrets: [],
          },
          {
            name: 'google',
            address: 'https://auth.example.com',
            isWebApp: false,
            hasBuild: false,
            missingSecrets: [],
          },
        ]);
        yield* start(oneApp('auth', 'google'));
        yield* logSays('auth-google', 'KEY=xyz');
        expect(yield* statuses).toEqual({
          'main auth-fake': 'Stopped',
          'main auth-google': 'Running',
        });
      }),
    ));

  it('leave a fixed address to one of two worktrees that take it over at once', () =>
    inShop(({ main }) =>
      Effect.gen(function* () {
        git(
          '-C',
          main,
          'worktree',
          'add',
          '-q',
          '-b',
          'third',
          `${main}-third`,
        );
        const { keep } = yield* Secrets;
        yield* keep('shop', { GOOGLE_KEY: 'xyz' });
        yield* start(oneApp('auth', 'google'));
        yield* Effect.all(
          [LOGIN, { ...MAIN, worktree: 'third' }].map((at) =>
            start(oneApp('auth', 'google'), at, true),
          ),
          { concurrency: 'unbounded' },
        );
        const running = Object.values(yield* statuses).filter(
          (status) => status === 'Running',
        );
        expect(running).toHaveLength(1);
      }),
    ));

  it('run in one worktree at a time when their address is fixed, unless taken over', () =>
    inShop(() =>
      Effect.gen(function* () {
        const secrets = yield* Secrets;
        yield* secrets.keep('shop', { GOOGLE_KEY: 'xyz' });
        yield* start(oneApp('auth', 'google'));
        const refused = yield* Effect.flip(
          start(oneApp('auth', 'google'), LOGIN),
        );
        expect(refused.message).toContain('in use by auth-google in shop/main');
        yield* start(oneApp('auth', 'google'), LOGIN, true);
        expect(yield* statuses).toEqual({
          'main auth-google': 'Stopped',
          'fix-login auth-google': 'Running',
        });
      }),
    ));
});

describe('all of them', () => {
  it('starts what is not running, a group or everything, and one failing stops no other', () =>
    inShop(() =>
      Effect.gen(function* () {
        const instances = yield* Instances;
        yield* start({ _tag: 'Group', group: 'shop' });
        expect(yield* statuses).toEqual({
          'main shop-agent-1': 'Running',
          'main shop-api': 'Running',
          'main shop-broken': 'Failed',
          'main shop-web': 'Running',
        });
        expect(yield* start({ _tag: 'All' })).toEqual([
          'auth-fake',
          'shop-broken',
          'tools-log',
        ]);
        yield* instances.stop({
          ...MAIN,
          what: { _tag: 'Group', group: 'shop' },
        });
        expect(yield* statuses).toMatchObject({
          'main auth-fake': 'Running',
          'main shop-agent-1': 'Stopped',
          'main shop-api': 'Stopped',
        });
      }),
    ));
});

it(
  'builds an app only once those it uses answer, so no build replaces files one is still reading',
  () =>
    inShop(() =>
      Effect.gen(function* () {
        expect(yield* start({ _tag: 'All' })).toEqual([
          'auth-fake',
          'shop-agent-1',
          'shop-api',
          'shop-broken',
          'shop-web',
          'tools-log',
        ]);
        yield* logSays('shop-api', 'Waiting for auth to answer\n$ echo built');
      }),
    ),
  15_000,
);

describe('deleting', () => {
  it('stops it and removes its data, and keeps git clean', () =>
    inShop(({ main }) =>
      Effect.gen(function* () {
        const instances = yield* Instances;
        yield* start(oneApp('auth', 'fake'));
        expect(String(git('-C', main, 'status', '--porcelain'))).toBe('');
        mkdirSync(join(main, 'auth-data'));
        yield* instances.remove({ ...MAIN, name: 'auth-fake' });
        expect(existsSync(join(main, 'auth-data'))).toBe(false);
        expect(yield* instances.list).toEqual([]);
      }),
    ));
});

it('takes every app down with DevTools', async () => {
  const pid = await inShop(() =>
    Effect.gen(function* () {
      const instances = yield* Instances;
      yield* start(oneApp('shop/agent'));
      yield* logSays('shop-agent-1', '\nPID=');
      const { text: log } = yield* instances.log({
        ...MAIN,
        name: 'shop-agent-1',
      });
      return Number(/PID=(\d+)$/m.exec(log)?.[1]);
    }),
  );
  expect(pid).toBeGreaterThan(0);
  expect(() => process.kill(pid, 0)).toThrow();
});

describe('browsers', () => {
  const WEB = { ...MAIN, name: 'shop-web' };

  it('open on a running web app, named for where it runs, and close when it stops', () =>
    inShop(({ main, chromium }) =>
      Effect.gen(function* () {
        const instances = yield* Instances;
        const browsers = yield* Browsers;
        yield* start(oneApp('shop/web'));
        const { id } = yield* instances.openBrowser(WEB);
        expect(id).toBe('browser-1.web.shop.main.shop');
        yield* browsers.settle(id);
        expect(chromium.opened[0]?.asked.profile).toBe(
          join(main, '.workbench', 'shop-web', 'browsers', '1'),
        );
        yield* start(oneApp('shop/web'));
        expect(yield* instances.answers(WEB)).toBe(true);
        expect(yield* browsers.list).toHaveLength(1);
        expect(chromium.opened[0]?.acts).toEqual([{ _tag: 'Reloaded' }]);
        yield* instances.stop({ ...MAIN, what: { _tag: 'All' } });
        expect(yield* browsers.list).toEqual([]);
        expect(chromium.opened[0]?.isOpen).toBe(false);
      }),
    ));

  it('stay with their Instance when its worktree goes to another branch', () =>
    inShop(({ main, chromium }) =>
      Effect.gen(function* () {
        const instances = yield* Instances;
        const { settle } = yield* Browsers;
        yield* start(oneApp('shop/web'));
        const { id } = yield* instances.openBrowser(WEB);
        yield* settle(id);
        git('-C', main, 'checkout', '-qb', 'other');
        expect(yield* instances.browsers).toMatchObject([
          { id, worktree: 'other', instance: 'shop-web' },
        ]);
        yield* instances.stop({
          project: 'shop',
          worktree: 'other',
          what: { _tag: 'All' },
        });
        expect(yield* instances.browsers).toEqual([]);
        expect(chromium.opened[0]?.isOpen).toBe(false);
      }),
    ));

  it('are refused for what is no web app, or does not run', () =>
    inShop(() =>
      Effect.gen(function* () {
        const { openBrowser } = yield* Instances;
        yield* start(oneApp('shop/api'));
        const none = yield* Effect.flip(
          openBrowser({ ...MAIN, name: 'shop-api' }),
        );
        expect(none.message).toContain('is not a web app');
        yield* start(oneApp('shop/web'));
        yield* Effect.flatMap(Instances, ({ stop }) =>
          stop({ ...MAIN, what: { _tag: 'All' } }),
        );
        const stopped = yield* Effect.flip(openBrowser(WEB));
        expect(stopped.message).toContain('is not running');
      }),
    ));
});
