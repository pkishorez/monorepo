import { Deferred, Effect, Layer } from 'effect';
import type { Stream } from 'effect';
import {
  CloudUiForConnectUiAnswers,
  PROVIDED,
  Refused,
} from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import type { Accounts } from '@kestack/connect-contracts/cloud-ui/for-connect-ui';
import { server } from '@kestack/rpc-toolkit/rpc/message-port';
import { about } from '../../about.ts';
import { Cloud } from '../../services/cloud/contract/index.ts';
import { ConnectUiBroken } from '../../services/connect-ui-page/contract/index.ts';

const handlersForConnectUi = <R>(
  host: ConnectUiHost<R>,
  opened: Deferred.Deferred<void>,
  ready: Deferred.Deferred<void>,
) => {
  const answers = CloudUiForConnectUiAnswers;
  return Layer.mergeAll(
    answers.toLayerHandler('About', () =>
      Effect.succeed({ ...about, ...PROVIDED }),
    ),
    answers.toLayerHandler('Release.Get', () =>
      Effect.as(Deferred.succeed(opened, undefined), {
        serverSha256: host.serverSha256,
      }),
    ),
    answers.toLayerHandler('Cloud.Ask', ({ body }) =>
      Effect.flatMap(Cloud, (cloud) => cloud.askForConnectUi(body)).pipe(
        Effect.map((answer) => ({ body: answer })),
        Effect.mapError(({ message }) => new Refused({ why: message })),
      ),
    ),
    answers.toLayerHandler('Accounts.Watch', () => host.accounts),
    answers.toLayerHandler('Accounts.Add', () => host.addAccount),
    answers.toLayerHandler('Accounts.SwitchTo', ({ id }) =>
      host.switchAccount(id),
    ),
    answers.toLayerHandler('Accounts.SignOut', () => host.signOut),
    answers.toLayerHandler('Accounts.SignOutAll', () => host.signOutAll),
    answers.toLayerHandler('Release.Check', () => host.checkRelease),
    answers.toLayerHandler('Screen.Ready', () =>
      Effect.asVoid(Deferred.succeed(ready, undefined)),
    ),
  );
};

export const serveConnectUi = <R>(host: ConnectUiHost<R>, port: MessagePort) =>
  Effect.gen(function* () {
    const opened = yield* Deferred.make<void>();
    const ready = yield* Deferred.make<void>();
    const unknown = yield* Deferred.make<never, ConnectUiBroken>();
    yield* Layer.build(
      server(
        CloudUiForConnectUiAnswers,
        handlersForConnectUi(host, opened, ready),
        port,
        {
          onUnknownCall: (call) =>
            Effect.gen(function* () {
              if (yield* Deferred.isDone(opened)) return;
              yield* Deferred.fail(
                unknown,
                new ConnectUiBroken({
                  message: `This page doesn’t know what Connect asked it: ${call}`,
                }),
              );
            }),
        },
      ),
    );
    return { broken: Deferred.await(unknown), ready: Deferred.await(ready) };
  });

export interface ConnectUiHost<R> {
  readonly serverSha256: string;
  readonly accounts: Stream.Stream<Accounts>;
  readonly addAccount: Effect.Effect<void>;
  readonly switchAccount: (id: string) => Effect.Effect<void>;
  readonly signOut: Effect.Effect<void>;
  readonly signOutAll: Effect.Effect<void>;
  readonly checkRelease: Effect.Effect<void, never, R>;
}
