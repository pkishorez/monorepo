import { Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  CloudForLauncher,
  PATH,
  VERSION,
} from '@kestack/connect-contracts/cloud/for-launcher';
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
  LauncherTooOld,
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
  ): Effect.Effect<string, CloudUnreachable | LauncherTooOld> => {
    const told = compatibilityMessage('Launcher', about);
    if (about.compatibility === 'compatible') return Effect.succeed(told);
    return about.compatibility === 'caller-too-old'
      ? Effect.fail(new LauncherTooOld({ message: told }))
      : unreachable(told);
  };

  return Layer.effect(Cloud)(
    Effect.map(RpcClient.make(CloudForLauncher), (cloud) => ({
      check: cloud
        .About()
        .pipe(
          Effect.catchTag('RpcClientError', refusals.RpcClientError),
          Effect.map(checkAbout(VERSION)),
          Effect.flatMap(fits),
          patiently,
        ),
      getExpectedVersions: cloud
        .GetExpectedVersions()
        .pipe(Effect.catchTags(refusals), patiently),
      reportComputer: (report) =>
        cloud
          .ReportComputer(report)
          .pipe(Effect.catchTags(refusals), patiently),
    })),
  ).pipe(Layer.provide(client(CloudForLauncher, { url: `${url}${PATH}` })));
};
