import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  Instance,
  ListedComputer,
  LocalPlugin,
} from '../../../../../server/rpc/heartbeat/contract/index.js';
import {
  InstanceStatuses,
  PluginStatus,
  PluginUses,
} from '@kestack/connect-plugin';
import { Listings } from '@kestack/connect-registry';
import { HostStatus } from '@kestack/connect-plugin/host';
import { Computer } from '../../../../../services/computer/contract/index.js';
import { Plugins } from '../../../../../services/plugins/contract/index.js';
import { Registry } from '../../../../../services/registry/contract/index.js';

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
  local: Schema.Boolean,
});

export const PluginsShape = Actor.define('Plugins', {
  description:
    'Every Plugin this Computer runs: one Instance child per Instance Connect Cloud lists and per local Plugin in its own registry, the Host API they tell their Status to, and the Computer API',
  requires: [Plugins, Registry, Computer],
  input: Input,
  props: {
    official: Schema.Array(Instance),
    computers: Schema.Array(ListedComputer),
    address: Schema.NullOr(
      Schema.Struct({ url: Schema.NullOr(Schema.String), key: Schema.String }),
    ),
    answeredAt: Schema.NullOr(Schema.Finite),
    checkedAt: Schema.Finite,
  },
  model: {
    ...Input.fields,
    instances: Schema.Record(Schema.String, Instance),
    refused: Schema.Record(Schema.String, Schema.String),
    statuses: InstanceStatuses,
    restarts: Schema.Record(Schema.String, Schema.Finite),
    hostPort: Schema.NullOr(Schema.Finite),
    places: Schema.Record(Schema.String, Place),
    said: Schema.Record(Schema.String, HostStatus),
    locals: Listings,
  },
  message: {
    InstancesChanged: { instances: Schema.Array(Instance) },
    LocalsListed: { locals: Listings },
    HostOpened: { port: Schema.Finite },
    InstancePrepared: {
      key: Schema.String,
      port: Schema.Finite,
      token: Schema.String,
      uses: PluginUses,
    },
    StatusSet: { key: Schema.String, status: HostStatus },
    StatusChanged: { key: Schema.String, status: PluginStatus },
    ReportRequested: {},
    RestartRequested: { plugin: Schema.String, name: Schema.String },
  },
  emits: {
    Changed: {
      statuses: InstanceStatuses,
      locals: Schema.Array(LocalPlugin),
      routes: Schema.Record(Schema.String, Route),
    },
    ReportRequested: {},
  },
});
