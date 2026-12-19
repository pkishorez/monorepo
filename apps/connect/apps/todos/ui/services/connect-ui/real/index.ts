import { Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  ConnectUiForAppUi,
  HELLO,
  VERSION,
} from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { client } from '@kestack/rpc-toolkit/rpc/message-port';
import { ConnectUi, ConnectUiUnreachable } from '../contract/index.ts';

const reachingOut = Effect.sync(() => {
  const { port1, port2 } = new MessageChannel();
  window.parent.postMessage(HELLO, '*', [port2]);
  return client(ConnectUiForAppUi, port1);
});

export const connectUiLayer = Layer.effect(ConnectUi)(
  Effect.map(RpcClient.make(ConnectUiForAppUi), (answerer) => ({
    about: answerer.About().pipe(
      Effect.timeout('2 seconds'),
      Effect.map(checkAbout(VERSION)),
      Effect.mapError(() => new ConnectUiUnreachable()),
    ),
  })),
).pipe(Layer.provide(Layer.unwrap(reachingOut)));
