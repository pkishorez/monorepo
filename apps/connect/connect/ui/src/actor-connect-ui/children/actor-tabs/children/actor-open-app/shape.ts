import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  BuildLocalApp,
  FilesWanted,
  KnownComputers,
  KnownApps,
  WantedFiles,
} from '../../../../../replica/index.ts';
import { Thing } from '@kestack/connect-contracts/connect-ui/for-app-ui';
import { Downloads as DeviceDownloads } from '@kestack/plugin-downloads';
import { AppCode } from '../../../../../services/app-code/contract/index.ts';
import { AppFrames } from '../../../../../services/app-frames/contract/index.ts';
import { AppStorage } from '../../../../../services/app-storage/contract/index.ts';
import { Back } from '../../../../../services/back/contract/index.ts';
import { ConnectServer } from '../../../../../services/connect-server/contract/index.ts';
import { Haptics } from '../../../../../services/haptics/contract/index.ts';
import { ScreenEdges } from '../../../../../services/screen-edges/contract/index.ts';
import { Account, Connections, Downloads } from '../../../../shared/index.ts';
import { AppRelease, YourApp } from '../../shared/index.ts';

const Sha256 = Schema.String.annotate({
  examples: ['todos-ui-1', 'todos-ui-2'],
});

const Why = Schema.String.annotate({
  examples: ['No UI for todos in this page'],
});

const NotBuilt = Schema.Struct({
  why: Why,
  lastBuiltAt: Schema.NullOr(Schema.Finite),
}).annotate({
  examples: [{ why: 'Connect didn’t answer', lastBuiltAt: null }],
});

export const OpenAppShape = Actor.define('OpenApp', {
  description:
    'The tab of one App: its own UI in a frame, told about every Computer the App runs on',
  requires: [
    AppCode,
    AppFrames,
    AppStorage,
    Back,
    ConnectServer,
    DeviceDownloads,
    Haptics,
    ScreenEdges,
    ...Replica.requires(
      KnownComputers,
      KnownApps,
      FilesWanted,
      WantedFiles,
      BuildLocalApp,
    ),
  ],
  props: {
    account: Account,
    connections: Connections,
    downloads: Downloads,
    app: YourApp,
    isShown: Schema.Boolean,
    thing: Schema.NullOr(Thing),
    release: AppRelease,
  },
  model: { notBuilt: Schema.NullOr(NotBuilt) },
  state: {
    Opening: {},
    Shown: { sha256: Sha256, isFullScreen: Schema.Boolean },
    Failed: { sha256: Sha256, why: Why },
  },
  message: {
    FrameShown: { sha256: Sha256 },
    FrameFailed: { sha256: Sha256, why: Why },
    FullScreenSaid: { isOn: Schema.Boolean },
    CheckAsked: Schema.Struct({}).annotate({
      title: 'Check for updates',
      description:
        'Asks Cloud again whether an update of an App waits, as asked in the App.',
    }),
    UpdateAsked: Schema.Struct({}).annotate({
      title: 'Update',
      description:
        'Moves this App to its newest, on every Computer, as asked in the App. Builds a Local App again.',
    }),
    StopBuildAsked: Schema.Struct({}).annotate({
      title: 'Stop the build',
      description: 'Ends the build of a Local App that is under way.',
    }),
    ThingClosed: {},
    BuildAnswered: { notBuilt: Schema.NullOr(NotBuilt) },
    TryAsked: Schema.Struct({}).annotate({
      title: 'Try again',
      description: 'Opens the App again after its screens could not be shown.',
    }),
  },
  emits: { UpdateAsked: {}, ThingLeft: {} },
  data: {
    computers: KnownComputers.data,
    apps: KnownApps.data,
    files: FilesWanted.data,
  },
});
