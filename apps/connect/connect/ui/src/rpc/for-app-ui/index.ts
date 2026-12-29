import { Effect, Layer, Stream } from 'effect';
import {
  ConnectUiForAppUiAnswers,
  Refused,
  PROVIDED,
} from '@kestack/connect-contracts/connect-ui/for-app-ui';
import type {
  AppComputer,
  AppRelease,
  FileName,
  KeptFile,
  SafeArea,
  Thing,
} from '@kestack/connect-contracts/connect-ui/for-app-ui';
import type { ReplicaStorage } from '@kestack/replica-toolkit';
import { ReplicaRpc } from '@kestack/replica-toolkit/rpc';
import { server } from '@kestack/rpc-toolkit/rpc/message-port';
import { MOMENT_PATTERNS } from '@kestack/plugin-haptics';
import { about } from '../../about.ts';
import { hapticsOn } from '../../replica/index.ts';
import { Haptics } from '../../services/haptics/contract/index.ts';

const handlersForAppUi = <R>(host: AppHost<R>) =>
  Layer.mergeAll(
    ConnectUiForAppUiAnswers.toLayerHandler('About', () =>
      Effect.succeed({ ...about, ...PROVIDED }),
    ),
    ConnectUiForAppUiAnswers.toLayerHandler('Computers.Watch', () =>
      Stream.map(host.computers, (computers) => ({ computers })),
    ),
    ConnectUiForAppUiAnswers.toLayerHandler('Screen.Watch', () =>
      Stream.map(host.safeArea, (safeArea) => ({ safeArea })),
    ),
    ConnectUiForAppUiAnswers.toLayerHandler(
      'Screen.HoldUntilBack',
      () => host.untilBack,
    ),
    ConnectUiForAppUiAnswers.toLayerHandler('Things.Watch', () =>
      Stream.map(host.thing, (thing) => ({ thing })),
    ),
    ConnectUiForAppUiAnswers.toLayerHandler('Things.Show', ({ thing }) =>
      host.showThing(thing),
    ),
    ConnectUiForAppUiAnswers.toLayerHandler('Things.Leave', () =>
      host.showThing(null),
    ),
    ConnectUiForAppUiAnswers.toLayerHandler(
      'Release.Watch',
      () => host.release,
    ),
    ConnectUiForAppUiAnswers.toLayerHandler(
      'Release.Check',
      () => host.checkRelease,
    ),
    ConnectUiForAppUiAnswers.toLayerHandler(
      'Release.Update',
      () => host.startUpdate,
    ),
    ConnectUiForAppUiAnswers.toLayerHandler(
      'Release.StopBuild',
      () => host.stopBuild,
    ),
    ConnectUiForAppUiAnswers.toLayerHandler('Files.Watch', () =>
      Stream.map(host.keptFiles, (files) => ({ files })),
    ),
    ConnectUiForAppUiAnswers.toLayerHandler('Files.Keep', (file) =>
      host.keepFile(file),
    ),
    ConnectUiForAppUiAnswers.toLayerHandler('Files.Forget', (file) =>
      host.forgetFile(file),
    ),
    ConnectUiForAppUiAnswers.toLayerHandler('Files.Open', (file) =>
      Effect.map(host.openKeptFile(file), (file) => ({ file })),
    ),
    ConnectUiForAppUiAnswers.toLayerHandler('Haptics.Play', ({ pattern }) =>
      Effect.flatMap(Haptics, ({ play }) =>
        Effect.when(play(pattern), hapticsOn),
      ).pipe(
        Effect.asVoid,
        Effect.mapError(({ message }) => new Refused({ why: message })),
      ),
    ),
    ConnectUiForAppUiAnswers.toLayerHandler('Haptics.Feel', ({ moment }) =>
      Effect.flatMap(Haptics, ({ play }) =>
        Effect.when(play(MOMENT_PATTERNS[moment]), hapticsOn),
      ).pipe(Effect.ignore),
    ),
    ReplicaRpc.handlers(host.storage),
  );

export const serveAppUi = <R>(host: AppHost<R>, port: MessagePort) =>
  Layer.build(server(ConnectUiForAppUiAnswers, handlersForAppUi(host), port));

export interface AppHost<R> {
  readonly storage: Layer.Layer<ReplicaStorage>;
  readonly computers: Stream.Stream<ReadonlyArray<AppComputer>>;
  readonly keptFiles: Stream.Stream<ReadonlyArray<KeptFile>>;
  readonly keepFile: (
    file: FileName & { readonly title: string },
  ) => Effect.Effect<void, Refused, R>;
  readonly forgetFile: (file: FileName) => Effect.Effect<void, Refused, R>;
  readonly openKeptFile: (file: FileName) => Effect.Effect<Blob, Refused, R>;
  readonly thing: Stream.Stream<Thing | null>;
  readonly showThing: (thing: Thing | null) => Effect.Effect<void>;
  readonly release: Stream.Stream<AppRelease>;
  readonly checkRelease: Effect.Effect<void>;
  readonly startUpdate: Effect.Effect<void>;
  readonly stopBuild: Effect.Effect<void>;
  readonly untilBack: Stream.Stream<void>;
  readonly safeArea: Stream.Stream<SafeArea>;
}
