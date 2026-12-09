import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  ListedComputer,
  Plugin,
} from '../../../../../server/rpc/heartbeat/contract/index.js';
import { PluginStatus, PluginUses, Statuses } from '@kestack/connect-plugin';
import { HostStatus } from '@kestack/connect-plugin/host';
import { Computer } from '../../../../../services/computer/contract/index.js';
import { Plugins } from '../../../../../services/plugins/contract/index.js';
import { Versions } from '../../../../../services/versions/contract/index.js';

const Input = Schema.Struct({
  home: Schema.String,
  computer: Schema.String,
  version: Schema.String,
  computerId: Schema.String,
  computerSocket: Schema.String,
});

const Place = Schema.Struct({
  port: Schema.Finite,
  token: Schema.String,
  uses: PluginUses,
});

export const Route = Schema.Struct({
  hash: Schema.String,
  port: Schema.NullOr(Schema.Finite),
  token: Schema.NullOr(Schema.String),
  uses: PluginUses,
});

export const PluginsShape = Actor.define('Plugins', {
  description:
    'Every Plugin this Computer runs: one child per Plugin Cloud lists for it, the Host API they tell their Status to, and the Computer API',
  requires: [Plugins, Versions, Computer],
  input: Input,
  props: {
    official: Schema.Array(Plugin),
    computers: Schema.Array(ListedComputer),
    address: Schema.NullOr(
      Schema.Struct({ url: Schema.NullOr(Schema.String), key: Schema.String }),
    ),
    answeredAt: Schema.NullOr(Schema.Finite),
    checkedAt: Schema.Finite,
  },
  model: {
    ...Input.fields,
    plugins: Schema.Record(Schema.String, Plugin),
    refused: Schema.Record(Schema.String, Schema.String),
    statuses: Statuses,
    restarts: Schema.Record(Schema.String, Schema.Finite),
    hostPort: Schema.NullOr(Schema.Finite),
    places: Schema.Record(Schema.String, Place),
    said: Schema.Record(Schema.String, HostStatus),
  },
  message: {
    PluginsChanged: { plugins: Schema.Array(Plugin) },
    HostOpened: { port: Schema.Finite },
    PluginPrepared: {
      key: Schema.String,
      port: Schema.Finite,
      token: Schema.String,
      uses: PluginUses,
    },
    StatusSet: { key: Schema.String, status: HostStatus },
    StatusChanged: { key: Schema.String, status: PluginStatus },
    ReportRequested: {},
    RestartRequested: { plugin: Schema.String },
  },
  emits: {
    Changed: {
      statuses: Statuses,
      routes: Schema.Record(Schema.String, Route),
    },
    ReportRequested: {},
  },
});
