import { Context, Effect, Fiber, Layer, Stream } from 'effect';
import { afterEach, expect, it } from 'vitest';
import { FRAME_CONNECT } from '@kestack/connect-host-contract';
import { Host } from '@kestack/connect-plugin/ui';
import { hostOver } from '@kestack/connect-plugin-ui/testing';
import {
  Accounts,
  Agents,
  Cloud,
  Frames,
  framesLayer,
  type Listing,
  Pages,
  Phone,
} from '@kestack/connect-hub/testing';
import { noAgentsHere, noPhoneHere } from '../../frame.ts';

const AT = { plugin: 'todos', account: 'ada' };

const LISTED: Listing = {
  _tag: 'Listed',
  plugins: [],
  computers: [
    {
      id: 'mac',
      name: 'Mac',
      reported: 'mac',
      kind: 'mac',
      online: true,
      lastSeen: 0,
      outdated: false,
      plugins: [
        {
          plugin: 'todos',
          title: 'Todos',
          on: true,
          runner: 'process',
          running: true,
          status: { _tag: 'Ready' },
          update: null,
          takesLinks: false,
          version: '1.0.0',
        },
      ],
    },
  ],
};

const hub = framesLayer.pipe(
  Layer.provide(
    Layer.mergeAll(
      Layer.succeed(Cloud, {
        listing: () => Stream.concat(Stream.make(LISTED), Stream.never),
      } as unknown as Cloud['Service']),
      Layer.succeed(Phone, noPhoneHere),
      Layer.succeed(Agents, noAgentsHere),
      Layer.succeed(Pages, {
        local: Effect.succeed(false),
      } as unknown as Pages['Service']),
      Layer.succeed(Accounts, {
        state: Stream.never,
      } as unknown as Accounts['Service']),
    ),
  ),
);

const frameDrawn = (mark: string) => {
  const frame = document.createElement('iframe');
  frame.setAttribute('data-app-frame', mark);
  frame.setAttribute('sandbox', 'allow-scripts');
  document.body.append(frame);
  return frame;
};

const connectFrom = (source: Window | null) => {
  const { port1, port2 } = new MessageChannel();
  dispatchEvent(
    new MessageEvent('message', {
      data: { _tag: FRAME_CONNECT },
      source,
      origin: 'null',
      ports: [port2],
    }),
  );
  return port1;
};

afterEach(() => document.body.replaceChildren());

it('serves the Host to the page on the port it handed over, and hears it drawn', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const frames = yield* Frames;
      const frame = frameDrawn('todos/ada');
      const events = yield* Effect.forkScoped(
        Stream.runCollect(Stream.take(frames.events(AT), 2)),
      );
      yield* Effect.sleep('10 millis');
      const port = connectFrom(frame.contentWindow);
      yield* Effect.addFinalizer(() => Effect.sync(() => port.close()));
      const host = Context.get(yield* Layer.build(hostOver(port)), Host);
      const [state] = yield* host.computers.pipe(
        Stream.take(1),
        Stream.runCollect,
      );
      expect(state).toMatchObject({
        account: 'ada',
        storage: 'ephemeral',
        computers: [{ id: 'mac', online: true, version: '1.0.0' }],
      });
      yield* host.ready;
      expect([...(yield* Fiber.join(events))]).toEqual([
        { _tag: 'Connected' },
        { _tag: 'Ready' },
      ]);
    }).pipe(Effect.provide(hub), Effect.scoped),
  ));

it('ignores a FrameConnect from a window it did not draw', () =>
  Effect.runPromise(
    Effect.gen(function* () {
      const frames = yield* Frames;
      frameDrawn('todos/ada');
      const stranger = document.createElement('iframe');
      document.body.append(stranger);
      const events = yield* Effect.forkScoped(
        Stream.runCollect(Stream.take(frames.events(AT), 1)),
      );
      yield* Effect.sleep('10 millis');
      const port = connectFrom(stranger.contentWindow);
      yield* Effect.addFinalizer(() => Effect.sync(() => port.close()));
      yield* Effect.sleep('50 millis');
      expect(events.pollUnsafe()).toBeUndefined();
    }).pipe(Effect.provide(hub), Effect.scoped),
  ));
