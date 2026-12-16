import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { HostStatus } from '@kestack/connect-plugin-contract/server';
import { PluginRun } from '@kestack/connect-cloud-contract/heartbeat';
import {
  PluginStatus,
  ReportedPlugin,
  Runner as Kind,
  Statuses,
} from '@kestack/connect-plugin-contract/shared';
import { Reach } from '@kestack/connect-plugin-contract/shared';
import { Agents } from '../../../../../services/agents/contract/index.js';
import { Computer } from '../../../../../services/computer/contract/index.js';
import { Control } from '../../../../../services/control/contract/index.js';
import { Releases } from '../../../../../services/releases/contract/index.js';
import { Runner } from '../../../../../services/runner/contract/index.js';
import { Secrets } from '../../../../../services/secrets/contract/index.js';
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
  checks: Schema.optionalKey(Schema.Boolean),
  runs: Schema.optionalKey(Schema.Array(Kind)),
  hostApi: Schema.NullOr(Schema.Finite),
  tables: Schema.NullOr(Schema.String),
  keys: Schema.optionalKey(Schema.Array(Schema.String)),
  actions: Schema.optionalKey(Schema.Finite),
});
export type Release = typeof Release.Type;

const Taken = Schema.Struct({ release: Release, fresh: Schema.Boolean });

const Place = Schema.Struct({ port: Schema.Finite, token: Schema.String });

export const Switched = Schema.Struct({
  switched: Schema.Array(Schema.String),
  held: Schema.Array(
    Schema.Struct({ plugin: Schema.String, why: Schema.String }),
  ),
});
export type Switched = typeof Switched.Type;

const Said = Schema.Struct({ token: Schema.String, status: HostStatus });

const Route = Schema.Struct({
  folder: Schema.String,
  port: Schema.NullOr(Schema.Finite),
  token: Schema.NullOr(Schema.String),
});

const Counts = Schema.Record(Schema.String, Schema.Finite);

export const PluginsShape = Actor.define('Plugins', {
  description:
    'Every Plugin this Computer runs: the Release of each it took when it started or when the User last asked for an update, the newest that keeps its stored data readable, one child per Plugin, the Host API they tell their Status to, and the Plugins whose next Release is taken even though it sets their data aside',
  requires: [Runner, Releases, Computer, Control, Store, Agents, Secrets],
  input: Input,
  props: { runs: Schema.Array(PluginRun), restartsAsked: Counts },
  model: {
    ...Input.fields,
    runs: Schema.Record(Schema.String, PluginRun),
    taken: Schema.Record(Schema.String, Taken),
    updates: Schema.Record(Schema.String, Schema.String),
    unavailable: Schema.Record(Schema.String, Schema.String),
    statuses: Statuses,
    restarts: Counts,
    restartsAsked: Counts,
    hostPort: Schema.NullOr(Schema.Finite),
    places: Schema.Record(Schema.String, Place),
    said: Schema.Record(Schema.String, Said),
    forced: Schema.Array(Schema.String),
    stored: Schema.Array(Schema.String),
    taking: Schema.Array(Schema.String),
    updatesAsked: Schema.Finite,
  },
  state: {
    Recovering: {},
    Running: {},
  },
  message: {
    Recovered: { forced: Schema.Array(Schema.String) },
    ForceAsked: { plugin: Schema.String },
    ForcedKept: { plugins: Schema.Array(Schema.String) },
    PluginsListed: { plugins: Schema.Array(PluginRun) },
    ReleaseFound: {
      plugin: Schema.String,
      release: Release,
      last: Schema.NullOr(Schema.String),
      breaks: Schema.Array(Schema.String),
      missing: Schema.Array(Schema.String),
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
    StatusSet: { key: Schema.String, token: Schema.String, status: HostStatus },
    StatusChanged: { key: Schema.String, status: PluginStatus },
    ReportRequested: {},
    RestartsAsked: { counts: Counts },
    RestartRequested: { plugin: Schema.String },
    UpdateAsked: {},
  },
  operations: {
    update: { args: {}, result: Switched },
  },
  emits: {
    Changed: {
      plugins: Schema.Record(Schema.String, ReportedPlugin),
      routes: Schema.Record(Schema.String, Route),
    },
    ReportRequested: {},
  },
});
