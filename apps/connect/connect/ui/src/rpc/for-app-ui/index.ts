import { Effect, Layer } from 'effect';
import type { Stream } from 'effect';
import {
  ConnectUiForAppUiAnswers,
  Refused,
  PROVIDED,
} from '@kestack/connect-contracts/connect-ui/for-app-ui';
import type {
  AppComputer,
  FileName,
  KeptFile,
  SafeArea,
} from '@kestack/connect-contracts/connect-ui/for-app-ui';
import type { ReplicaStorage } from '@kestack/replica-toolkit';
import { ReplicaRpc } from '@kestack/replica-toolkit/rpc';
import { server } from '@kestack/rpc-toolkit/rpc/message-port';
import { about } from '../../about.ts';
import { Haptics } from '../../services/haptics/contract/index.ts';

const handlersForAppUi = <R>(host: AppHost<R>) =>
  Layer.mergeAll(
    ConnectUiForAppUiAnswers.toLayerHandler('About', () =>
      Effect.succeed({ ...about, ...PROVIDED }),
    ),
    ConnectUiForAppUiAnswers.toLayerHandler('Computers', () => host.computers),
    ConnectUiForAppUiAnswers.toLayerHandler('KeptFiles', () => host.keptFiles),
    ConnectUiForAppUiAnswers.toLayerHandler('KeepFile', (file) =>
      host.keepFile(file),
    ),
    ConnectUiForAppUiAnswers.toLayerHandler('ForgetFile', (file) =>
      host.forgetFile(file),
    ),
    ConnectUiForAppUiAnswers.toLayerHandler('OpenKeptFile', (file) =>
      host.openKeptFile(file),
    ),
    ConnectUiForAppUiAnswers.toLayerHandler(
      'FullScreen',
      () => host.fullScreen,
    ),
    ConnectUiForAppUiAnswers.toLayerHandler('SafeArea', () => host.safeArea),
    ConnectUiForAppUiAnswers.toLayerHandler('PlayHaptic', ({ pattern }) =>
      Effect.flatMap(Haptics, ({ play }) => play(pattern)).pipe(
        Effect.mapError(({ message }) => new Refused({ why: message })),
      ),
    ),
    ReplicaRpc.handlers(host.storage),
  );

export const serveAppUi = <R>(host: AppHost<R>, port: MessagePort) =>
  Layer.build(
    server(ConnectUiForAppUiAnswers, port).pipe(
      Layer.provide(handlersForAppUi(host)),
    ),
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
