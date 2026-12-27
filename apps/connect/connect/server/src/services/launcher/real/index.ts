import { Effect, Layer } from 'effect';
import { RpcClient } from 'effect/rpc';
import {
  LauncherForConnectServer,
  PATH,
  REVISION,
} from '@kestack/connect-contracts/launcher/for-connect-server';
import type { ToolsAddressSeen } from '@kestack/connect-contracts/launcher/for-connect-server';
import { checkAbout } from '@kestack/connect-contracts/compatibility';
import { client } from '@kestack/rpc-toolkit/rpc/http';
import { Launcher, LauncherUnreachable } from '../contract/index.ts';

const toLauncher = (url: string) =>
  client(LauncherForConnectServer, { url: `${url}${PATH}` });

export const askSetup = ({
  url,
  key,
}: {
  readonly url: string;
  readonly key: string;
}) =>
  RpcClient.make(LauncherForConnectServer).pipe(
    Effect.flatMap((launcher) => launcher['Setup.Get']({ key })),
    Effect.scoped,
    Effect.provide(toLauncher(url)),
    Effect.mapError((failed) =>
      failed._tag === 'Refused'
        ? new Error(`The Launcher gave no setup: ${failed.why}`)
        : new Error(
            `Could not reach the Launcher at ${url}: ${failed.message}`,
          ),
    ),
  );

export const offerTools = (
  { url, key }: { readonly url: string; readonly key: string },
  tools: ToolsAddressSeen,
) =>
  RpcClient.make(LauncherForConnectServer).pipe(
    Effect.flatMap((launcher) => launcher['Tools.Offer']({ key, tools })),
    Effect.scoped,
    Effect.provide(toLauncher(url)),
    Effect.mapError(
      (failed) =>
        new Error(
          `The Launcher did not take the tools: ${failed._tag === 'Refused' ? failed.why : failed.message}`,
        ),
    ),
  );

export const launcherLayer = (url: string) =>
  Layer.effect(Launcher)(
    Effect.map(RpcClient.make(LauncherForConnectServer), (launcher) => ({
      about: launcher.About().pipe(
        Effect.map(checkAbout(REVISION)),
        Effect.mapError(() => new LauncherUnreachable()),
      ),
      checkWithCloud: launcher['Cloud.Check']().pipe(
        Effect.mapError(() => new LauncherUnreachable()),
      ),
    })),
  ).pipe(Layer.provide(toLauncher(url)));
