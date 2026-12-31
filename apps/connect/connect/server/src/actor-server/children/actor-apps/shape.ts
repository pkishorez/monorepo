import { Schema } from 'effect';
import { WantedApp } from '@kestack/connect-contracts/cloud-server/for-connect-server';
import {
  LocalApp,
  LocalStatus,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Actor } from '@kestack/kabuki';
import { AppFiles } from '../../../services/app-files/contract/index.ts';
import { AppStatus, Sha256, Tools } from './children/actor-app/index.ts';

const Pace = Schema.Struct({ again: Schema.Finite, longest: Schema.Finite });

const Id = WantedApp.fields.id.annotate({ examples: ['todos', 'notes'] });

const Installed = Schema.Struct({ id: Id, sha256: Sha256 });

const Wanted = Schema.Struct({ ...WantedApp.fields, id: Id });

const Input = {
  connect: Schema.String,
  pace: Pace,
};

const Seen = Schema.Union([
  Schema.TaggedStruct('Building', {}),
  Schema.TaggedStruct('NotBuilt', {}),
  Schema.TaggedStruct('Downloading', {}),
  Schema.TaggedStruct('NotDownloaded', { why: Schema.String }),
  Schema.TaggedStruct('Starting', {}),
  Schema.TaggedStruct('Running', {
    start: Schema.Finite,
    tools: Schema.NullOr(Tools),
  }),
  Schema.TaggedStruct('Updating', {
    start: Schema.Finite,
    tools: Schema.NullOr(Tools),
    problem: Schema.NullOr(Schema.String),
  }),
  Schema.TaggedStruct('Crashed', { why: Schema.String }),
  Schema.TaggedStruct('Stopped', {}),
]);

const AppsSeen = Schema.Struct({
  apps: Schema.Array(
    Schema.Struct({
      id: Schema.String,
      serverSha256: Schema.NullOr(Schema.String),
      status: Seen,
      local: Schema.NullOr(LocalApp),
    }),
  ),
  leftBehind: Schema.Array(Schema.String),
});

export const Refused = Schema.TaggedStruct('Refused', { why: Schema.String });

export const AppsShape = Actor.define('Apps', {
  description:
    'The Apps Cloud wants on this Computer, each run by its own App unless it is stopped, and those from a folder built by their own LocalApp first; the files no longer wanted, deleted; and the data of Apps no longer wanted',
  requires: [AppFiles],
  input: Input,
  props: { wanted: Schema.NullOr(Schema.Array(Wanted)) },
  model: {
    ...Input,
    wanted: Schema.Array(Wanted),
    withData: Schema.Array(Schema.String),
    onDisk: Schema.Array(Installed),
    deleting: Schema.Array(Schema.String),
    statuses: Schema.Record(Schema.String, AppStatus),
    notDownloaded: Schema.Record(
      Schema.String,
      Schema.Struct({ sha256: Sha256, why: Schema.String }),
    ),
    built: Schema.Record(Schema.String, LocalStatus),
    starts: Schema.Record(Schema.String, Schema.Finite),
  },
  state: {
    Recovering: {},
    Waiting: {},
    Watching: {},
  },
  message: {
    Recovered: {
      withData: Schema.Array(Id),
      onDisk: Schema.Array(Installed),
      wanted: Schema.NullOr(Schema.Array(Wanted)),
    },
    WantedHeard: { wanted: Schema.Array(Wanted) },
    AppChanged: { id: Id, status: AppStatus },
    AppNotDownloaded: { id: Id, sha256: Sha256, why: Schema.String },
    LocalAppChanged: { id: Id, status: LocalStatus },
    DeleteAsked: { id: Id },
    DataDeleted: { id: Id },
    DeleteFailed: { id: Id, why: Schema.String },
    ServerRemoved: { id: Id, sha256: Sha256 },
  },
  operations: {
    apps: { args: {}, stream: AppsSeen },
    deleteData: {
      args: { id: Schema.String },
      result: Schema.Void,
      error: Refused,
    },
  },
});

export type Wanted = typeof Wanted.Type;
export type Installed = typeof Installed.Type;
export type AppsSeen = typeof AppsSeen.Type;
