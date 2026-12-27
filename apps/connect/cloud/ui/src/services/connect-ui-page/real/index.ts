import { Deferred, Effect, Layer } from 'effect';
import { HANDSHAKE } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import type { ConnectUi } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { ConnectUiBroken, ConnectUiPage } from '../contract/index.ts';

const broken = (error: unknown) =>
  new ConnectUiBroken({
    message: error instanceof Error ? error.message : String(error),
  });

const imported = (code: Blob) =>
  Effect.acquireUseRelease(
    Effect.sync(() =>
      URL.createObjectURL(code.slice(0, code.size, 'text/javascript')),
    ),
    (url) =>
      Effect.tryPromise({
        try: (): Promise<ConnectUi> => import(/* @vite-ignore */ url),
        catch: broken,
      }),
    (url) => Effect.sync(() => URL.revokeObjectURL(url)),
  );

const wholePage = Effect.acquireRelease(
  Effect.sync(() => {
    const page = document.createElement('div');
    page.style.cssText = 'position:absolute;inset:0';
    document.body.append(page);
    return page;
  }),
  (page) => Effect.sync(() => page.remove()),
);

export const importedConnectUiPageLayer = Layer.succeed(ConnectUiPage)({
  show: (code, port) =>
    Effect.gen(function* () {
      const { [HANDSHAKE]: show } = yield* imported(code);
      const page = yield* wholePage;
      const ended = yield* Deferred.make<never, ConnectUiBroken>();
      const onBroken = (error: unknown) => {
        queueMicrotask(() =>
          Deferred.doneUnsafe(ended, Effect.fail(broken(error))),
        );
      };
      yield* Effect.acquireRelease(
        Effect.try({ try: () => show(page, port, onBroken), catch: broken }),
        (end) => Effect.sync(end),
      );
      return { broken: Deferred.await(ended) };
    }),
});
