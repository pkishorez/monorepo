import { Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  CloudServerForLauncher,
  PATH,
  REVISION,
} from '@kestack/connect-contracts/cloud-server/for-launcher';
import {
  checkAbout,
  compatibilityMessage,
} from '@kestack/connect-contracts/compatibility';
import type { CheckedAbout } from '@kestack/connect-contracts/compatibility';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import {
  Cloud,
  CloudRefused,
  CloudUnreachable,
  SignInRefused,
} from '../contract/index.ts';

const PATIENCE = '15 seconds';

export const cloudLayer = (url: string) => {
  const unreachable = (reason: string) =>
    Effect.fail(
      new CloudUnreachable({
        message: `Could not reach Connect at ${url}: ${reason}`,
      }),
    );
  const patiently = <A, E>(asked: Effect.Effect<A, E>) =>
    asked.pipe(
      Effect.catchDefect((defect) => unreachable(`${defect}`)),
      Effect.timeoutOrElse({
        duration: PATIENCE,
        orElse: () => unreachable(`no answer in ${PATIENCE}`),
      }),
    );
  const refusals = {
    Refused: ({ why }: { readonly why: string }) =>
      Effect.fail(new CloudRefused({ message: why })),
    Unauthenticated: () => Effect.fail(new SignInRefused()),
    Forbidden: ({ reason }: { readonly reason: string }) => unreachable(reason),
    Unavailable: () => unreachable('it could not check the sign-in'),
    AccountChanged: () => Effect.fail(new SignInRefused()),
    RpcClientError: ({ message }: { readonly message: string }) =>
      unreachable(message),
  };

  const fits = (
    about: CheckedAbout,
  ): Effect.Effect<string, CloudUnreachable> => {
    const told = compatibilityMessage('Launcher', about);
    return about.compatibility === 'compatible'
      ? Effect.succeed(told)
      : unreachable(told);
  };

  return Layer.effect(Cloud)(
    Effect.map(RpcClient.make(CloudServerForLauncher), (cloud) => ({
      check: cloud
        .About()
        .pipe(
          Effect.catchTag('RpcClientError', refusals.RpcClientError),
          Effect.map(checkAbout(REVISION)),
          Effect.flatMap(fits),
          patiently,
        ),
      checkIn: (said) =>
        cloud['Computer.CheckIn'](said).pipe(
          Effect.catchTags(refusals),
          patiently,
        ),
    })),
  ).pipe(
    Layer.provide(client(CloudServerForLauncher, { url: `${url}${PATH}` })),
  );
};
