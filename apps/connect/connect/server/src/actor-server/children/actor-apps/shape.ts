import { Schema } from 'effect';
import {
  AppId,
  AppVersion,
} from '@kestack/connect-contracts/cloud-server/for-connect-server';
import { Actor } from '@kestack/kabuki';
import { AppFiles } from '../../../services/app-files/contract/index.ts';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { AppDownload, AppStatus } from './children/actor-app/index.ts';

const Pace = Schema.Struct({ again: Schema.Finite, longest: Schema.Finite });

const Id = AppId.annotate({ examples: ['todos', 'notes'] });

const Version = AppVersion.annotate({ examples: ['1.4.0', '1.5.0'] });

const Installed = Schema.Struct({ id: Id, version: Version });

const Wanted = Schema.Struct({
  id: Id,
  version: Version,
  needs: Schema.Record(Schema.String, Schema.String),
  manifest: AppDownload,
  server: AppDownload,
});

const Input = {
  computerId: Schema.String,
  connect: Schema.String,
  pace: Pace,
};

const Seen = Schema.Union([
  Schema.TaggedStruct('Downloading', {}),
  Schema.TaggedStruct('Starting', {}),
  Schema.TaggedStruct('Running', { start: Schema.Finite }),
  Schema.TaggedStruct('Updating', { to: Schema.String, start: Schema.Finite }),
  Schema.TaggedStruct('Crashed', { why: Schema.String }),
  Schema.TaggedStruct('Outdated', { why: Schema.String }),
]);

const AppsSeen = Schema.Struct({
  apps: Schema.Array(
    Schema.Struct({ id: Schema.String, version: Schema.String, status: Seen }),
  ),
  leftBehind: Schema.Array(Schema.String),
});

export const Refused = Schema.TaggedStruct('Refused', { why: Schema.String });

export const AppsShape = Actor.define('Apps', {
  description:
    'The Apps Cloud wants on this Computer, each run by its own App; the versions no longer wanted, deleted; and the data of Apps no longer wanted',
  requires: [AppFiles, Cloud],
  input: Input,
  model: {
    ...Input,
    wanted: Schema.Array(Wanted),
    withData: Schema.Array(Schema.String),
    onDisk: Schema.Array(Installed),
    deleting: Schema.Array(Schema.String),
    statuses: Schema.Record(Schema.String, AppStatus),
    starts: Schema.Record(Schema.String, Schema.Finite),
    checks: Schema.Finite,
    checkIn: Schema.Finite,
    checkTries: Schema.Finite,
  },
  state: {
    Recovering: {},
    Asking: {},
    Watching: {},
  },
  message: {
    Recovered: { withData: Schema.Array(Id), onDisk: Schema.Array(Installed) },
    WantedHeard: { wanted: Schema.Array(Wanted) },
    WantedNotHeard: { why: Schema.String },
    CheckAsked: {},
    AppChanged: { id: Id, status: AppStatus },
    DeleteAsked: { id: Id },
    DataDeleted: { id: Id },
    DeleteFailed: { id: Id, why: Schema.String },
    VersionRemoved: { id: Id, version: Version },
  },
  operations: {
    apps: { args: {}, stream: AppsSeen },
    checkWithCloud: { args: {}, result: Schema.Void },
    deleteData: {
      args: { id: Schema.String },
      result: Schema.Void,
      error: Refused,
    },
  },
});

export const CHECK_EVERY = 60 * 60 * 1000;

export type Wanted = typeof Wanted.Type;
export type Installed = typeof Installed.Type;
export type AppsSeen = typeof AppsSeen.Type;
