import { Effect, Layer, Redacted } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  CloudServerForConnectServer,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/cloud-server/for-connect-server';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { Cloud, CloudRefused, CloudUnreachable } from '../contract/index.ts';

const PATIENCE = '15 seconds';

export const cloudLayer = ({
  url,
  token,
  key,
}: {
  readonly url: string;
  readonly token: Redacted.Redacted;
  readonly key: Redacted.Redacted;
}) => {
  const unreachable = (reason: string) =>
    Effect.fail(
      new CloudUnreachable({
        message: `Could not reach Connect at ${url}: ${reason}`,
      }),
    );
  const refused = (message: string) =>
    Effect.fail(new CloudRefused({ message }));
  const patiently = <A, E>(asked: Effect.Effect<A, E>) =>
    asked.pipe(
      Effect.catchDefect((defect) => unreachable(`${defect}`)),
      Effect.timeoutOrElse({
        duration: PATIENCE,
        orElse: () => unreachable(`no answer in ${PATIENCE}`),
      }),
    );
  const answered = {
    Refused: ({ why }: { readonly why: string }) => refused(why),
    Unauthenticated: () => refused('This computer is signed out'),
    AccountChanged: () => refused('This computer is signed out'),
    Forbidden: ({ reason }: { readonly reason: string }) => unreachable(reason),
    Unavailable: () => unreachable('it could not check the sign-in'),
    RpcClientError: ({ message }: { readonly message: string }) =>
      unreachable(message),
  };
  return Layer.effect(Cloud)(
    Effect.map(RpcClient.make(CloudServerForConnectServer), (cloud) => ({
      about: cloud.About().pipe(
        Effect.map(checkAbout(VERSION)),
        Effect.catchTag('RpcClientError', ({ message }) =>
          unreachable(message),
        ),
        patiently,
      ),
      updateComputer: ({ status, ...said }) =>
        cloud
          .UpdateComputer({
            ...said,
            status:
              status._tag === 'Online'
                ? { ...status, key: Redacted.value(key) }
                : status,
          })
          .pipe(Effect.catchTags(answered), patiently),
      wantedApps: (computerId) =>
        cloud
          .WantedApps({ computerId })
          .pipe(Effect.catchTags(answered), patiently),
    })),
  ).pipe(
    Layer.provide(
      client(CloudServerForConnectServer, {
        url: `${url}${PATH}`,
        headers: { authorization: `Bearer ${Redacted.value(token)}` },
      }),
    ),
  );
};
