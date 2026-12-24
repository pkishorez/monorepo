import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import {
  FilesWanted,
  KnownComputers,
  KnownReleases,
  WantedFiles,
} from '../../../replica/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { Downloads as DownloadsService } from '../../../services/downloads/contract/index.ts';
import { Account, Connections, Downloads } from '../../shared/index.ts';

const Why = Schema.String.annotate({ examples: ['This device is full'] });

const FileId = Schema.String.annotate({ examples: ['one'] });

export const FilesShape = Actor.define('Files', {
  description:
    'Downloads every file the User asked to keep on this device, from its own Computer, whether or not its App is open, and removes the files of an App that left the User’s Apps',
  requires: [
    Cloud,
    DownloadsService,
    ...Replica.requires(
      KnownComputers,
      KnownReleases,
      FilesWanted,
      WantedFiles,
    ),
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
    releases: KnownReleases.data,
    files: FilesWanted.data,
  },
});
