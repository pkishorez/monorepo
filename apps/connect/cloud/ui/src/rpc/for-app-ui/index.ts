import { Effect, Layer } from 'effect';
import type { Stream } from 'effect';
import {
  CloudUiForAppUi,
  Refused,
  VERSION,
} from '@kestack/connect-contracts/cloud-ui/for-app-ui';
import type {
  AppComputer,
  FileName,
  KeptFile,
  SafeArea,
} from '@kestack/connect-contracts/cloud-ui/for-app-ui';
import type { ReplicaStorage } from '@kestack/replica-toolkit';
import { ReplicaRpc } from '@kestack/replica-toolkit/rpc';
import { server } from '@kestack/rpc-toolkit/rpc/message-port';
import { about } from '../../about.ts';
import { Haptics } from '../../services/haptics/contract/index.ts';

const handlersForAppUi = <R>(host: AppHost<R>) =>
  Layer.mergeAll(
    CloudUiForAppUi.toLayerHandler('About', () =>
      Effect.succeed({ ...about, version: VERSION }),
    ),
    CloudUiForAppUi.toLayerHandler('Computers', () => host.computers),
    CloudUiForAppUi.toLayerHandler('KeptFiles', () => host.keptFiles),
    CloudUiForAppUi.toLayerHandler('KeepFile', (file) => host.keepFile(file)),
    CloudUiForAppUi.toLayerHandler('ForgetFile', (file) =>
      host.forgetFile(file),
    ),
    CloudUiForAppUi.toLayerHandler('OpenKeptFile', (file) =>
      host.openKeptFile(file),
    ),
    CloudUiForAppUi.toLayerHandler('FullScreen', () => host.fullScreen),
    CloudUiForAppUi.toLayerHandler('SafeArea', () => host.safeArea),
    CloudUiForAppUi.toLayerHandler('PlayHaptic', ({ pattern }) =>
      Effect.flatMap(Haptics, (haptics) => haptics.play(pattern)).pipe(
        Effect.catchTag('HapticsUnavailable', ({ message }) =>
          Effect.fail(new Refused({ why: message })),
        ),
      ),
    ),
    ReplicaRpc.handlers(host.storage),
  );

export const serveAppUi = <R>(host: AppHost<R>, port: MessagePort) =>
  Layer.build(
    server(CloudUiForAppUi, port).pipe(Layer.provide(handlersForAppUi(host))),
  );

export interface AppHost<R> {
  readonly storage: Layer.Layer<ReplicaStorage>;
  readonly computers: Stream.Stream<ReadonlyArray<AppComputer>>;
  readonly keptFiles: Stream.Stream<ReadonlyArray<KeptFile>>;
  readonly keepFile: (
    file: FileName & { readonly title: string },
  ) => Effect.Effect<void, Refused, R>;
  readonly forgetFile: (file: FileName) => Effect.Effect<void, Refused, R>;
  readonly openKeptFile: (file: FileName) => Effect.Effect<Blob, Refused, R>;
  readonly fullScreen: Stream.Stream<void>;
  readonly safeArea: Stream.Stream<SafeArea>;
}
