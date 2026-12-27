import { Deferred, Effect, Layer, Scheduler } from 'effect';
import { createRoot } from 'react-dom/client';
import { ConnectUiBroken, ConnectUiPage } from '../contract/index.ts';
import { StandIn } from './stand-in.tsx';

export const standInConnectUiPageLayer = Layer.effect(ConnectUiPage)(
  Effect.gen(function* () {
    const world = Layer.succeed(Scheduler.Scheduler)(
      yield* Scheduler.Scheduler,
    );
    return {
      show: (_, port) =>
        Effect.gen(function* () {
          const ended = yield* Deferred.make<never, ConnectUiBroken>();
          yield* Effect.acquireRelease(
            Effect.sync(() => {
              const page = document.createElement('div');
              page.style.cssText = 'position:absolute;inset:0';
              document.body.append(page);
              const root = createRoot(page, {
                identifierPrefix: 'connect-',
                onUncaughtError: (error) => {
                  queueMicrotask(() =>
                    Deferred.doneUnsafe(
                      ended,
                      Effect.fail(
                        new ConnectUiBroken({ message: String(error) }),
                      ),
                    ),
                  );
                },
              });
              root.render(<StandIn port={port} world={world} />);
              return { page, root };
            }),
            ({ page, root }) =>
              Effect.sync(() => {
                root.unmount();
                page.remove();
              }),
          );
          return { broken: Deferred.await(ended) };
        }),
    };
  }),
);
