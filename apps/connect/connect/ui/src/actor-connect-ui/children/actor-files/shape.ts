import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Downloads as DeviceDownloads } from '@kestack/plugin-downloads';
import { Replica, ReplicaStorage } from '@kestack/replica-toolkit';
import {
  FilesWanted,
  KnownComputers,
  KnownApps,
  WantedFiles,
} from '../../../replica/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { Account, Connections, Downloads } from '../../shared/index.ts';

const Why = Schema.String.annotate({ examples: ['This device is full'] });

const FileId = Schema.String.annotate({ examples: ['one'] });

export const FilesShape = Actor.define('Files', {
  description:
    'Downloads every file the User asked to keep on this device, from its own Computer, whether or not its App is open, and keeps nothing on it of an App or a Computer that is gone',
  requires: [
    Cloud,
    DeviceDownloads,
    ReplicaStorage,
    ...Replica.requires(KnownComputers, KnownApps, FilesWanted, WantedFiles),
  ],
  props: { account: Account, connections: Connections },
  model: {
    listed: Schema.NullOr(Downloads),
    refused: Schema.Record(
      Schema.String,
      Schema.Struct({ url: Schema.String, why: Schema.String }),
    ),
  },
  message: {
    Listed: { downloads: Downloads },
    Asked: {
      file: FileId,
      url: Schema.String,
      why: Schema.NullOr(Why),
    },
  },
  emits: { Told: { downloads: Downloads } },
  data: {
    computers: KnownComputers.data,
    apps: KnownApps.data,
    files: FilesWanted.data,
  },
});
