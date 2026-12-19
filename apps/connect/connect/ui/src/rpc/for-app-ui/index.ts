import { Effect, Layer, Stream } from 'effect';
import {
  ConnectUiForAppUi,
  HELLO,
  VERSION,
} from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { server } from '@kestack/rpc-toolkit/rpc/message-port';
import { about } from '../../about.ts';

const handlers = ConnectUiForAppUi.toLayer({
  About: () => Effect.succeed({ ...about, version: VERSION }),
});

const portsFrom = (origin: string) =>
  Stream.fromEventListener<MessageEvent>(window, 'message').pipe(
    Stream.filter((event) => event.origin === origin && event.data === HELLO),
    Stream.flatMap((event) => Stream.fromIterable(event.ports)),
  );

export const forAppUi = (origin: string) =>
  Layer.effectDiscard(
    portsFrom(origin).pipe(
      Stream.runForEach((port) =>
        Effect.forkScoped(
          Layer.launch(
            server(ConnectUiForAppUi, port).pipe(Layer.provide(handlers)),
          ),
        ),
      ),
      Effect.forkScoped({ startImmediately: true }),
    ),
  );
