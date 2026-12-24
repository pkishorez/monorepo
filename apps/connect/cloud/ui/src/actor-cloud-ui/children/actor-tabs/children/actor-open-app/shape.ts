import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  FilesWanted,
  KnownComputers,
  KnownReleases,
  WantedFiles,
} from '../../../../../replica/index.ts';
import { AppCode } from '../../../../../services/app-code/contract/index.ts';
import { AppFrames } from '../../../../../services/app-frames/contract/index.ts';
import { AppStorage } from '../../../../../services/app-storage/contract/index.ts';
import { Back } from '../../../../../services/back/contract/index.ts';
import { Downloads as DownloadsService } from '../../../../../services/downloads/contract/index.ts';
import { Haptics } from '../../../../../services/haptics/contract/index.ts';
import { ScreenEdges } from '../../../../../services/screen-edges/contract/index.ts';
import { Account, Connections, Downloads } from '../../../../shared/index.ts';
import { Went } from '../../shared/index.ts';

const Version = Schema.String.annotate({ examples: ['0.0.1', '0.0.2'] });

const Why = Schema.String.annotate({
  examples: ['No UI for todos in this page'],
});

export const OpenAppShape = Actor.define('OpenApp', {
  description:
    'The tab of one App: its own UI in a frame, told about every Computer the App runs on',
  requires: [
    AppCode,
    AppFrames,
    AppStorage,
    Back,
    DownloadsService,
    Haptics,
    ScreenEdges,
    ...Replica.requires(
      KnownComputers,
      KnownReleases,
      FilesWanted,
      WantedFiles,
    ),
  ],
  props: {
    account: Account,
    connections: Connections,
    downloads: Downloads,
    app: Schema.Struct({
      id: Schema.String,
      name: Schema.String,
      icon: Schema.String,
      version: Schema.String,
    }),
    isShown: Schema.Boolean,
  },
  state: {
    Opening: {},
    Shown: { version: Version, isFullScreen: Schema.Boolean },
    Failed: { version: Version, why: Why },
  },
  message: {
    Went,
    FrameShown: { version: Version },
    FrameFailed: { version: Version, why: Why },
    FullScreenSaid: { isOn: Schema.Boolean },
    TryAsked: Schema.Struct({}).annotate({
      title: 'Try again',
      description: 'Opens the App again after its screens could not be shown.',
    }),
  },
  emits: { Went },
  data: {
    computers: KnownComputers.data,
    releases: KnownReleases.data,
    files: FilesWanted.data,
  },
});
