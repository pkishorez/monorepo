import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Effect, Fiber, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  FRAME_CONNECT,
  FRAME_FAILED,
  HostRpc,
  HostRefused,
  noPhone,
} from '@kestack/connect-protocol/frame';
import { client as portClient } from '@kestack/rpc-toolkit/rpc/message-port';
import { Framed } from '../../../actor-device/children/actor-account/children/actor-plugin-tab/view/framed.tsx';
import { type Kept, PageRefused, Pages } from '../../pages/contract/index.ts';
import { Phone } from '../../phone/contract/index.ts';
import { Frames } from '../contract/index.ts';
import { framesLayer } from '../real/index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const ORIGIN = 'https://todos-plugin.kishore.test';

const AT = { plugin: 'todos', account: 'ada' };

let resized: () => void = () => {};

beforeEach(() => {
  vi.stubGlobal(
    'ResizeObserver',
    class {
      targets: Array<Element> = [];
      constructor(told: (entries: ReadonlyArray<object>) => void) {
        resized = () => told(this.targets.map((target) => ({ target })));
      }
      observe(target: Element) {
        this.targets.push(target);
      }
      unobserve() {}
      disconnect() {}
    },
  );
  vi.stubGlobal('CSS', { escape: (text: string) => text });
});

afterEach(() => vi.unstubAllGlobals());

const draw = (url = `${ORIGIN}/`) => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <Framed
        url={url}
        title="Todos"
        at={AT}
        ready={false}
        onLoad={() => {}}
      />,
    ),
  );
  const frame = host.querySelector('iframe')!;
  Object.defineProperty(frame, 'contentWindow', {
    value: Object.create(window) as Window,
  });
  const say = (
    data: unknown,
    origin = ORIGIN,
    ports: ReadonlyArray<MessagePort> = [],
  ) =>
    window.dispatchEvent(
      Object.assign(new Event('message'), {
        data,
        origin,
        source: frame.contentWindow,
        ports,
      }),
    );
  const sized = (bottom: number) => {
    frame.getBoundingClientRect = () =>
      ({ top: 0, left: 0, right: bottom === 0 ? 0 : 393, bottom }) as DOMRect;
  };
  return {
    say,
    sized,
    done: () => {
      act(() => root.unmount());
      host.remove();
    },
  };
};

const quietPhone = Layer.succeed(
  Phone,
  Phone.of({
    offers: Effect.succeed(noPhone),
    state: () => Stream.make({ offers: noPhone, downloads: [], links: [] }),
    feel: () => Effect.void,
    notify: () => Effect.void,
    download: () => Effect.fail(new HostRefused({ why: 'no phone' })),
    readDownload: () => Effect.fail(new HostRefused({ why: 'no phone' })),
    removeDownload: () => Effect.void,
    takeLink: () => Effect.fail(new HostRefused({ why: 'no phone' })),
    shared: Stream.make([]),
    hand: () => Effect.void,
    keepAccounts: () => Effect.void,
    keepComputers: () => Effect.void,
    tapped: Stream.empty,
    shown: Effect.void,
  }),
);

const pagesOf = (local: boolean, kept: Kept | null = null) =>
  Layer.succeed(
    Pages,
    Pages.of({
      url: () => Effect.succeed(null),
      back: Effect.succeed(null),
      open: () => Effect.void,
      local: Effect.succeed(local),
      page: (plugin) => ({ stage: null, plugin, zone: 'kishore.test' }),
      prepare: () => Effect.fail(new PageRefused({ why: 'unused' })),
      update: () =>
        Effect.succeed({
          url: `${LOCAL}?connect-version=2`,
          version: '2',
          installedAt: 2,
        }),
      check: () => Effect.succeed('2'),
      kept: () => Stream.make(kept),
      relay: (at, asked) =>
        Stream.make(
          {
            _tag: 'Head' as const,
            status: 200,
            headers: { 'x-plugin': at.plugin },
          },
          {
            _tag: 'Bytes' as const,
            bytes: Uint8Array.from(new TextEncoder().encode(asked.path)),
          },
        ),
    }),
  );

const LOCAL = 'kestack-page://todos/';

const testLayer = framesLayer.pipe(
  Layer.provide(Layer.merge(quietPhone, pagesOf(false))),
);

it('connects a MessagePort from the app’s own frame and runs HostRpc over it', async () => {
  const page = draw();
  page.sized(700);
  const channel = new MessageChannel();
  const result = await Effect.scoped(
    Effect.gen(function* () {
      const frames = yield* Frames;
      const listening = yield* Effect.forkChild(
        frames.events(AT).pipe(Stream.take(3), Stream.runCollect),
      );
      yield* Effect.sleep('10 millis');
      page.say({ _tag: FRAME_FAILED, why: 'a stranger' }, 'https://evil.test');
      page.say({ _tag: 'NotAMessage' });
      page.say({ _tag: FRAME_CONNECT }, ORIGIN, [channel.port2]);
      const clientContext = yield* Layer.build(
        portClient(HostRpc, channel.port1),
      );
      const rpc = yield* RpcClient.make(HostRpc).pipe(
        Effect.provideContext(clientContext),
      );
      const firstState = yield* rpc
        .Watch()
        .pipe(Stream.take(1), Stream.runCollect);
      yield* rpc.Ready();
      yield* rpc.SetFills({ fills: true });
      const events = yield* Fiber.join(listening);
      return { events: [...events], firstState: [...firstState] };
    }),
  ).pipe(Effect.provide(testLayer), Effect.runPromise);

  expect(result.events).toEqual([
    { _tag: 'Connected' },
    { _tag: 'Ready' },
    { _tag: 'Fills', fills: true },
  ]);
  expect(result.firstState).toEqual([
    {
      insets: { top: 0, right: 0, bottom: 0, left: 0 },
      screen: { top: 0, right: 0, bottom: 0, left: 0 },
      offers: { feel: false, notify: false, download: false, links: false },
      downloads: [],
      links: [],
      account: 'ada',
    },
  ]);
  channel.port1.close();
  channel.port2.close();
  page.done();
});

it('hears boot failure from the app’s frame and ignores strangers', async () => {
  const page = draw();
  const events = await Effect.scoped(
    Effect.gen(function* () {
      const frames = yield* Frames;
      const listening = yield* Effect.forkChild(
        frames.events(AT).pipe(Stream.take(1), Stream.runCollect),
      );
      yield* Effect.sleep('10 millis');
      page.say({ _tag: FRAME_FAILED, why: 'stranger' }, 'https://evil.test');
      page.say({ _tag: FRAME_FAILED, why: 'no bundle' });
      return yield* Fiber.join(listening);
    }),
  ).pipe(Effect.provide(testLayer), Effect.runPromise);
  expect([...events]).toEqual([{ _tag: 'Failed', why: 'no bundle' }]);
  expect(typeof resized).toBe('function');
  page.done();
});

it('relays a Local page’s calls to its door, tells it which Plugin it is, and updates it when asked', async () => {
  const page = draw(`${LOCAL}?connect-version=1`);
  page.sized(700);
  const channel = new MessageChannel();
  const result = await Effect.scoped(
    Effect.gen(function* () {
      const frames = yield* Frames;
      const listening = yield* Effect.forkChild(
        frames.events(AT).pipe(Stream.take(2), Stream.runCollect),
      );
      yield* Effect.sleep('10 millis');
      page.say({ _tag: FRAME_CONNECT }, 'kestack-page://todos', [
        channel.port2,
      ]);
      const clientContext = yield* Layer.build(
        portClient(HostRpc, channel.port1),
      );
      const rpc = yield* RpcClient.make(HostRpc).pipe(
        Effect.provideContext(clientContext),
      );
      const [state] = yield* rpc
        .Watch()
        .pipe(Stream.take(1), Stream.runCollect);
      const parts = yield* rpc
        .Fetch({ method: 'GET', path: '/connect/computers', headers: {} })
        .pipe(Stream.runCollect);
      yield* rpc.CheckForUpdate();
      const [checked] = yield* rpc
        .Watch()
        .pipe(Stream.take(1), Stream.runCollect);
      yield* rpc.UpdateNow();
      const events = yield* Fiber.join(listening);
      return { state, parts: [...parts], checked, events: [...events] };
    }),
  ).pipe(
    Effect.provide(
      framesLayer.pipe(
        Layer.provide(
          Layer.merge(
            quietPhone,
            pagesOf(true, {
              url: `${LOCAL}?connect-version=1`,
              version: '1',
              installedAt: 1,
            }),
          ),
        ),
      ),
    ),
    Effect.runPromise,
  );
  expect(result.state).toMatchObject({
    page: { stage: null, plugin: 'todos', zone: 'kishore.test' },
    calls: 'relay',
    installed: {
      version: '1',
      installedAt: 1,
      newer: null,
      busy: null,
      failed: null,
    },
  });
  expect(result.parts).toEqual([
    { _tag: 'Head', status: 200, headers: { 'x-plugin': 'todos' } },
    {
      _tag: 'Bytes',
      bytes: Uint8Array.from(new TextEncoder().encode('/connect/computers')),
    },
  ]);
  expect(result.checked?.installed?.newer).toBe('2');
  expect(result.events).toEqual([
    { _tag: 'Connected' },
    { _tag: 'Updated', url: `${LOCAL}?connect-version=2` },
  ]);
  channel.port1.close();
  channel.port2.close();
  page.done();
});
