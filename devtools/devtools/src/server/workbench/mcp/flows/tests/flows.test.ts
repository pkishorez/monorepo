import { Effect, Layer, Stream } from 'effect';
import { expect, it } from 'vitest';
import type {
  FlowReport,
  ListedFlows,
  NotedFlows,
} from '@kestack/devtools-kabuki/devtools';
import { Tunnel } from '../../../../tunnel/contract/index.js';
import type { OpenTunnel } from '../../../../tunnel/shared/index.js';
import { InstanceRefused } from '../../../rpc/workbench/contract/index.js';
import { FlowPages } from '../../../services/flow-pages/contract/index.js';
import { FlowSites } from '../../../services/flow-sites/contract/index.js';
import { Projects } from '../../../services/projects/contract/index.js';
import { Videos } from '../../../services/videos/contract/index.js';
import type { VideoAsked } from '../../../services/videos/contract/index.js';
import { Wifi } from '../../../services/wifi/contract/index.js';
import { FlowsTools } from '../contract/index.js';
import { handlers } from '../real/index.js';

const group = (id: string, name: string, parent: string | null = null) => ({
  id,
  kind: 'group' as const,
  name,
  depth: parent === null ? 0 : 1,
  parent,
  story: [],
});

const flow = (id: string, name: string, depth: number) => ({
  id,
  kind: 'flow' as const,
  name,
  depth,
  parent: id.split('/').slice(0, -1).join('/'),
  story: ['opens', id],
});

const step = (id: string, from: string, to: string) => ({
  id,
  name: id,
  about: null,
  from,
  to,
  needs: [],
  unless: [],
  gives: [],
  ends: [],
  do: [`clicks ${id}`],
});

const listed: ListedFlows = {
  flows: [
    group('orders', 'Orders'),
    flow('orders/buys', 'Buys bread', 1),
    flow('orders/empty', 'Has nothing', 1),
    {
      ...flow('orders/till', 'The till', 1),
      kind: 'states' as const,
      states: [
        { id: 'open', name: 'Open', about: null, step: 1 },
        { id: 'shut', name: 'Shut', about: null, step: 2 },
      ],
      of: [{ by: 'role' as const, value: 'form' }],
    },
    group('people', 'People'),
    group('people/in', 'Signing in', 'people'),
    flow('people/in/signs', 'Signs in', 2),
    flow('people/in/empty', 'Forgets the name', 2),
  ],
  openings: [
    { id: 'opens', name: 'Opens the shop', at: 'shop', gives: [], do: [] },
  ],
  steps: [step('pays', 'shop', 'till'), step('leaves', 'till', 'shop')],
};

const site = {
  app: 'shop/web',
  worktree: 'main',
  path: '/flows/shop/main/shop-web/',
  builtAt: 7,
  folder: '/shop/.workbench/flows/shop-web',
  files: '/shop/.workbench/flows/shop-web/site',
};

const reportFor = (isOk: boolean): FlowReport => ({
  ok: isOk,
  steps: [{ id: 'pays', name: 'Pays', ok: isOk, from: 0, to: 1 }],
  failure: isOk ? null : { step: 0, act: null, reason: 'no till' },
});

const makeShop = (given: { readonly tunnel?: OpenTunnel } = {}) => {
  let noted: NotedFlows = { flagged: null, tested: {} };
  const recorded: Array<VideoAsked> = [];
  const services = Layer.mergeAll(
    Layer.succeed(Projects)({
      list: Effect.succeed([]),
      add: () => Effect.die('not here'),
      remove: () => Effect.void,
      worktreeHolding: () =>
        Effect.succeed({ project: 'shop', worktree: 'main', path: '/shop' }),
    }),
    Layer.succeed(FlowSites)({
      list: Effect.succeed([site]),
      build: ({ app }) =>
        app === site.app
          ? Effect.succeed(site)
          : new InstanceRefused({ message: 'These have: shop/web.' }),
      noted: () => Effect.sync(() => noted),
      flag: (_, flows) =>
        Effect.sync(
          () => void (noted = { ...noted, flagged: { at: 1, flows } }),
        ),
      keepTested: (_, tested) =>
        Effect.sync(
          () =>
            void (noted = { ...noted, tested: { ...noted.tested, ...tested } }),
        ),
    }),
    Layer.succeed(FlowPages)({
      listed: () => Effect.succeed(listed),
      play: ({ size, stories }) =>
        Effect.succeed(
          stories.map((story) =>
            reportFor(size === 'desktop' || !story.includes('orders/empty')),
          ),
        ),
    }),
    Layer.succeed(Videos)({
      record: (one) =>
        Effect.sync(() => {
          recorded.push(one);
          return { file: one.file, seconds: 14.9, problem: null };
        }),
    }),
    Layer.succeed(Wifi)({ address: Effect.succeed('https://10.0.0.2:14401') }),
    Layer.succeed(Tunnel)({
      now: Effect.succeed(given.tunnel ?? null),
      open: Effect.die('not here'),
      close: Effect.void,
    }),
  );
  const call = (
    name: keyof typeof FlowsTools.tools,
    params: Record<string, unknown> = {},
  ) =>
    Effect.gen(function* () {
      const toolkit = yield* FlowsTools;
      const results = yield* toolkit.handle(name, {
        folder: '/shop',
        app: site.app,
        ...params,
      } as never);
      return String((yield* Stream.runCollect(results)).at(-1)?.result);
    }).pipe(
      Effect.provide(
        handlers({ devtools: 'http://127.0.0.1:14400' }).pipe(
          Layer.provide(services),
        ),
      ),
    );
  const why = (...asked: Parameters<typeof call>) =>
    Effect.map(
      Effect.flip(call(...asked)),
      (refused) => (refused as { message: string }).message,
    );
  return { call, why, recorded, noted: () => noted };
};

it('flags what changed, by flow or by group, and answers every link', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const shop = makeShop();
      const built = yield* shop.call('flows_build', {
        changed: ['people', 'buys'],
      });
      expect(shop.noted().flagged?.flows).toEqual([
        'orders/buys',
        'people/in/signs',
        'people/in/empty',
      ]);
      expect(built).toContain('3 flows flagged as changed, of 5');
      expect(built).toContain(`http://127.0.0.1:14400${site.path}`);
      expect(built).toContain(`https://10.0.0.2:14401${site.path}`);
      expect(built).not.toContain('Anywhere');

      const tunnel = { address: 'https://one.trycloudflare.com', key: 'k' };
      expect(
        yield* makeShop({ tunnel }).call('flows_build', { changed: [] }),
      ).toContain(`Anywhere: ${tunnel.address}${site.path}?key=k`);
    }),
  ));

it('refuses an id that is of no flow or of several, and flags nothing', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const shop = makeShop();
      expect(yield* shop.why('flows_build', { changed: ['gone'] })).toContain(
        'No flow or group has the id gone',
      );
      expect(yield* shop.why('flows_build', { changed: ['empty'] })).toContain(
        'orders/empty, people/in/empty',
      );
      expect(shop.noted().flagged).toBeNull();
    }),
  ));

it('tests on both sizes, keeps how each went, and lists them with it', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const shop = makeShop();
      yield* shop.call('flows_build', { changed: ['orders/empty'] });
      const tested = yield* shop.call('flows_test', { flows: ['orders'] });
      expect(tested).toBe(
        [
          '2 of 3 flows passed, on a phone and on a desktop',
          '✗ orders/empty: on a phone, at “Pays”: no till',
          '✓ orders/buys',
          '✓ orders/till',
        ].join('\n'),
      );
      expect(shop.noted().tested).toEqual({
        'orders/buys': null,
        'orders/empty': 'on a phone, at “Pays”: no till',
        'orders/till': null,
      });
      const list = yield* shop.call('flows_list');
      expect(list.indexOf('orders/empty  Has nothing  ✗')).toBeLessThan(
        list.indexOf('All:'),
      );
      expect(list).toContain('orders/buys  Buys bread  ✓');
      expect(list).toContain(
        'orders/till  The till  (component states: Open, Shut)  ✓',
      );
      expect(yield* shop.call('flows_test')).toMatch(/^4 of 5 flows/);
    }),
  ));

it('puts a story of one’s own together step by step, and plays it without keeping how it went', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const shop = makeShop();
      expect(yield* shop.call('flows_list', { story: [] })).toMatch(/^opens/);
      const next = yield* shop.call('flows_list', { story: ['opens'] });
      expect(next).toBe('pays  pays\n  clicks pays');
      expect(
        yield* shop.call('flows_test', { story: ['opens', 'pays'] }),
      ).toMatch(/^1 of 1 flow passed/);
      expect(shop.noted().tested).toEqual({});
    }),
  ));

it('records a file of its own for each flow, size, sound and story', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const shop = makeShop();
      expect(yield* shop.why('flows_record', { size: 'phone' })).toContain(
        'flows_list',
      );
      const made = yield* shop.call('flows_record', {
        flows: ['orders'],
        size: 'phone',
        sound: true,
      });
      expect(made).toContain(
        'orders/buys\n/shop/.workbench/videos/shop-web-orders-buys-phone-sound.mp4\n15 s',
      );
      const long = Array.from({ length: 12 }, (_, at) => `a-long-step/${at}`);
      for (const more of [
        { flows: ['buys'], size: 'phone' },
        { story: long, size: 'phone' },
        { story: long, size: 'desktop' },
        { story: [...long, 'one-more'], size: 'phone' },
      ])
        yield* shop.call('flows_record', more);
      const files = shop.recorded.map(({ file }) => file);
      expect(files).toHaveLength(7);
      expect(new Set(files).size).toBe(7);
    }),
  ));
