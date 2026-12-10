import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  HostStatus,
  PluginRun,
  PluginStatus,
  ReportedPlugin,
  Statuses,
} from '@kestack/connect-protocol/heartbeat';
import { Reach } from '@kestack/connect-protocol/package';
import { Computer } from '../../../../../services/computer/contract/index.js';
import { Releases } from '../../../../../services/releases/contract/index.js';
import { Runner } from '../../../../../services/runner/contract/index.js';
import { Store } from '../../../../../services/store/contract/index.js';

const Input = Schema.Struct({
  home: Schema.String,
  computer: Schema.String,
  version: Schema.String,
  computerId: Schema.String,
  computerSocket: Schema.String,
  releasesEvery: Schema.Finite,
});

export const Release = Schema.Struct({
  version: Schema.String,
  folder: Schema.String,
  title: Schema.String,
  reach: Schema.NullOr(Reach),
  takesLinks: Schema.optionalKey(Schema.Boolean),
  minCli: Schema.String,
  tables: Schema.NullOr(Schema.String),
});
export type Release = typeof Release.Type;

const Taken = Schema.Struct({ release: Release, fresh: Schema.Boolean });

const Place = Schema.Struct({ port: Schema.Finite, token: Schema.String });

const Route = Schema.Struct({
  folder: Schema.String,
  port: Schema.NullOr(Schema.Finite),
  token: Schema.NullOr(Schema.String),
});

export const PluginsShape = Actor.define('Plugins', {
  description:
    'Every Plugin this Computer runs: the newest Release of each that keeps its stored data readable, one child per Plugin, and the Host API they tell their Status to',
  requires: [Runner, Releases, Computer, Store],
  input: Input,
  props: { runs: Schema.Array(PluginRun) },
  model: {
    ...Input.fields,
    runs: Schema.Record(Schema.String, PluginRun),
    taken: Schema.Record(Schema.String, Taken),
    updates: Schema.Record(Schema.String, Schema.String),
    unavailable: Schema.Record(Schema.String, Schema.String),
    statuses: Statuses,
    restarts: Schema.Record(Schema.String, Schema.Finite),
    hostPort: Schema.NullOr(Schema.Finite),
    places: Schema.Record(Schema.String, Place),
    said: Schema.Record(Schema.String, HostStatus),
  },
  message: {
    PluginsListed: { plugins: Schema.Array(PluginRun) },
    ReleaseFound: {
      plugin: Schema.String,
      release: Release,
      last: Schema.NullOr(Schema.String),
      breaks: Schema.Array(Schema.String),
      forced: Schema.Boolean,
      kept: Schema.NullOr(Release),
    },
    ReleaseFailed: { plugin: Schema.String, why: Schema.String },
    HostOpened: { port: Schema.Finite },
    PluginPrepared: {
      key: Schema.String,
      port: Schema.Finite,
      token: Schema.String,
    },
    StatusSet: { key: Schema.String, status: HostStatus },
    StatusChanged: { key: Schema.String, status: PluginStatus },
    ReportRequested: {},
    RestartRequested: { plugin: Schema.String },
  },
  emits: {
    Changed: {
      plugins: Schema.Record(Schema.String, ReportedPlugin),
      routes: Schema.Record(Schema.String, Route),
    },
    ReportRequested: {},
  },
});
