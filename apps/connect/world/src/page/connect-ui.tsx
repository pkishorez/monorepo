import { Deferred, Effect, Layer } from 'effect';
import type { Socket } from 'effect/socket';
import { ConnectUiBroken, ConnectUiPage } from '@kestack/connect-cloud-ui';
import { drawConnectUi } from '@kestack/connect-ui';
import type { Device } from '@kestack/connect-ui';
import { Published } from '../fakes/parts/index.ts';

const broken = (error: unknown) =>
  new ConnectUiBroken({
    message: error instanceof Error ? error.message : String(error),
  });

export const connectUiInPageLayer = Layer.effect(ConnectUiPage)(
  Effect.gen(function* () {
    const { isBroken } = yield* Published;
    const device = Layer.succeedContext(
      yield* Effect.context<Device | Socket.WebSocketConstructor>(),
    );
    return {
      show: (code, port, into) =>
        Effect.gen(function* () {
          if (yield* isBroken(yield* Effect.promise(() => code.text())))
            return yield* broken('This Connect is broken on purpose');
          const ended = yield* Deferred.make<never, ConnectUiBroken>();
          const onBroken = (error: unknown) => {
            queueMicrotask(() =>
              Deferred.doneUnsafe(ended, Effect.fail(broken(error))),
            );
          };
          yield* Effect.acquireRelease(
            Effect.sync(() => drawConnectUi({ into, port, onBroken, device })),
            (hide) => Effect.sync(hide),
          );
          return { broken: Deferred.await(ended) };
        }),
    };
  }),
);
