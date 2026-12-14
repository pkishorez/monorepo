import { Effect, Fiber, Layer, type Scope, Stream } from 'effect';
import { RpcClient } from 'effect/rpc';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { HostRpc } from '@kestack/connect-host-contract';
import { client } from '@kestack/rpc-toolkit/rpc/message-port';
import { Accounts } from '../../accounts/contract/index.ts';
import { Agents } from '../../agents/contract/index.ts';
import { Cloud } from '../../cloud/contract/index.ts';
import { Pages } from '../../pages/contract/index.ts';
import { Phone } from '../../phone/contract/index.ts';
import { Frames } from '../contract/index.ts';
import { framesLayer } from '../real/index.ts';
import { frameOf } from '../real/handshake.ts';

const AT = { plugin: 'notes', account: 'ada' };

const frameHere = (attributes: Record<string, string>) => {
  const frame = document.createElement('iframe');
  for (const [name, value] of Object.entries(attributes))
    frame.setAttribute(name, value);
  document.body.append(frame);
  return frame;
};

const connectFrom = (
  source: Window | null,
  origin = 'null',
  ports: ReadonlyArray<MessagePort> = [],
) =>
  new MessageEvent('message', {
    data: { _tag: 'FrameConnect' },
    source,
    origin,
    ports: [...ports],
  });

afterEach(() => {
  document.body.replaceChildren();
  vi.restoreAllMocks();
});

describe('frameOf', () => {
  it('knows a sandboxed frame by the window that sent the message', () => {
    const frame = frameHere({
      'data-app-frame': 'notes/ada',
      sandbox: 'allow-scripts',
    });
    const heard = frameOf(connectFrom(frame.contentWindow));
    expect(heard?.at).toEqual(AT);
    expect(heard?.frame).toBe(frame);
  });

  it('ignores a message from any other window', () => {
    frameHere({ 'data-app-frame': 'notes/ada', sandbox: 'allow-scripts' });
    expect(frameOf(connectFrom(window))).toBeNull();
    expect(frameOf(connectFrom(null))).toBeNull();
  });

  it('holds a page kept on the phone to the origin of its frame', () => {
    const frame = frameHere({
      'data-app-frame': 'notes/ada',
      src: 'http://localhost:4100/notes/',
    });
    expect(
      frameOf(connectFrom(frame.contentWindow, 'http://elsewhere.test')),
    ).toBeNull();
    const heard = frameOf(
      connectFrom(frame.contentWindow, 'http://localhost:4100'),
    );
    expect(heard?.at).toEqual(AT);
  });
});

const services = Layer.mergeAll(
  Layer.succeed(Cloud, {
    listing: () => Stream.never,
  } as unknown as Cloud['Service']),
  Layer.succeed(Phone, {} as Phone['Service']),
  Layer.succeed(Agents, {} as Agents['Service']),
  Layer.succeed(Accounts, {
    state: Stream.never,
  } as unknown as Accounts['Service']),
  Layer.succeed(Pages, {
    local: Effect.succeed(false),
  } as unknown as Pages['Service']),
);

const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope | Frames>) =>
  Effect.runPromise(
    effect.pipe(
      Effect.provide(framesLayer.pipe(Layer.provide(services))),
      Effect.scoped,
    ),
  );

describe('framesLayer', () => {
  it('serves the Host on the port the page hands over with FrameConnect, and posts nothing back', () =>
    run(
      Effect.gen(function* () {
        const frames = yield* Frames;
        const frame = frameHere({
          'data-app-frame': 'notes/ada',
          sandbox: 'allow-scripts',
        });
        const posted = vi.spyOn(frame.contentWindow!, 'postMessage');
        const events = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(frames.events(AT), 2)),
        );
        yield* Effect.sleep('10 millis');

        const { port1, port2 } = new MessageChannel();
        yield* Effect.addFinalizer(() =>
          Effect.sync(() => {
            port1.close();
            port2.close();
          }),
        );
        dispatchEvent(connectFrom(frame.contentWindow, 'null', [port2]));

        const context = yield* Layer.build(client(HostRpc, port1));
        const host = yield* RpcClient.make(HostRpc).pipe(
          Effect.provideContext(context),
        );
        yield* host.Drawn();
        expect(Array.from(yield* Fiber.join(events))).toEqual([
          { _tag: 'Connected' },
          { _tag: 'Ready' },
        ]);
        expect(posted).not.toHaveBeenCalled();
      }),
    ));

  it('reports a page that connects without handing over its port', () =>
    run(
      Effect.gen(function* () {
        const frames = yield* Frames;
        const frame = frameHere({
          'data-app-frame': 'notes/ada',
          sandbox: 'allow-scripts',
        });
        const events = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(frames.events(AT), 1)),
        );
        yield* Effect.sleep('10 millis');
        dispatchEvent(connectFrom(frame.contentWindow));
        expect(Array.from(yield* Fiber.join(events))).toEqual([
          {
            _tag: 'Failed',
            why: 'The page connected without handing over its port.',
          },
        ]);
      }),
    ));

  it('reports a page that could not start', () =>
    run(
      Effect.gen(function* () {
        const frames = yield* Frames;
        const frame = frameHere({
          'data-app-frame': 'notes/ada',
          sandbox: 'allow-scripts',
        });
        const events = yield* Effect.forkChild(
          Stream.runCollect(Stream.take(frames.events(AT), 1)),
        );
        yield* Effect.sleep('10 millis');
        dispatchEvent(
          new MessageEvent('message', {
            data: { _tag: 'FrameFailed', why: 'No WebGL.' },
            source: frame.contentWindow,
            origin: 'null',
          }),
        );
        expect(Array.from(yield* Fiber.join(events))).toEqual([
          { _tag: 'Failed', why: 'No WebGL.' },
        ]);
      }),
    ));
});
