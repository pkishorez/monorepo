import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { Effect, Fiber, Layer, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import {
  FRAME_CONNECT,
  FRAME_FAILED,
  FrameRpc,
  HostRefused,
  noPhone,
} from '@kestack/connect-protocol/frame';
import { client as portClient } from '@kestack/rpc-toolkit/rpc/message-port';
import { Framed } from '../../../actor-device/children/actor-account/children/actor-plugin-tab/view/framed.tsx';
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

const draw = () => {
  const host = document.createElement('div');
  document.body.appendChild(host);
  const root = createRoot(host);
  act(() =>
    root.render(
      <Framed
        url={`${ORIGIN}/`}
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
  }),
);

const testLayer = framesLayer.pipe(Layer.provide(quietPhone));

it('connects a MessagePort from the app’s own frame and runs FrameRpc over it', async () => {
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
        portClient(FrameRpc, channel.port1),
      );
      const rpc = yield* RpcClient.make(FrameRpc).pipe(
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
      offers: { feel: false, notify: false, download: false, links: false },
      downloads: [],
      links: [],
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
