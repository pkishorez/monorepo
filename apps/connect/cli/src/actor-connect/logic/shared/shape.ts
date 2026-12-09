import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  Instance,
  ListedComputer,
  LocalPlugin,
} from '../../../server/rpc/heartbeat/contract/index.js';
import { InstanceStatuses, PluginUses } from '@kestack/connect-plugin';
import { Cloud } from '../../../services/cloud/contract/index.js';
import { Control } from '../../../services/control/contract/index.js';
import { SignIn } from '../../../services/sign-in/contract/index.js';
import { Store } from '../../../services/store/contract/index.js';

export const Connection = Schema.Struct({
  name: Schema.String,
  computerName: Schema.String,
  cloud: Schema.String,
  version: Schema.String,
});

export const TunnelSettings = Schema.Struct({
  port: Schema.Finite,
  origins: Schema.Array(Schema.String),
  reachEvery: Schema.Finite,
  rotateKeyEvery: Schema.Finite,
});

export const Settings = Schema.Struct({
  heartbeatEvery: Schema.Finite,
  firstRetryAfter: Schema.Finite,
  tunnel: TunnelSettings,
  home: Schema.String,
  computerSocket: Schema.String,
});
export type Settings = typeof Settings.Type;

export const Input = Schema.Struct({
  connection: Connection,
  settings: Settings,
});
export type Input = typeof Input.Type;

export const Who = Schema.Struct({
  user: Schema.Struct({ id: Schema.String, email: Schema.String }),
  connection: Schema.Struct({ id: Schema.String, name: Schema.String }),
});
export type Who = typeof Who.Type;

export const Address = Schema.Struct({
  url: Schema.NullOr(Schema.String),
  key: Schema.String,
});
export type Address = typeof Address.Type;

export const Why = Schema.TaggedUnion({
  Requested: {},
  Removed: {},
  Outdated: { line: Schema.String },
  Failed: { reason: Schema.String },
});
export type Why = typeof Why.Type;

const Route = Schema.Struct({
  hash: Schema.String,
  port: Schema.NullOr(Schema.Finite),
  token: Schema.NullOr(Schema.String),
  uses: PluginUses,
  local: Schema.Boolean,
});

export const ConnectShape = Actor.define('Connect', {
  description:
    'One Computer on this machine: signed in, known to Connect Cloud, reachable through its Tunnel, and running its Plugins',
  requires: [SignIn, Store, Cloud, Control],
  input: Input,
  model: {
    ...Input.fields,
    address: Schema.NullOr(Address),
    official: Schema.Array(Instance),
    statuses: InstanceStatuses,
    locals: Schema.Array(LocalPlugin),
    routes: Schema.Record(Schema.String, Route),
    computers: Schema.Array(ListedComputer),
    answeredAt: Schema.NullOr(Schema.Finite),
    checkedAt: Schema.Finite,
    reportsAsked: Schema.Finite,
    signIn: Schema.Struct({
      at: Schema.NullOr(Schema.Finite),
      refusals: Schema.Finite,
    }),
  },
  state: {
    SigningIn: { who: Schema.NullOr(Who) },
    SignedIn: { who: Who },
    Stopped: { why: Why },
  },
  message: {
    SignedIn: { who: Who },
    SignInFailed: { reason: Schema.String },
    SignedOut: {},
    ConnectionRemoved: {},
    CliOutdated: { line: Schema.String },
    InstancesChanged: { instances: Schema.Array(Instance) },
    CloudAnswered: { computers: Schema.Array(ListedComputer) },
    AnswerAged: {},
    TunnelAddressChanged: Address,
    TunnelFailed: { reason: Schema.String },
    PluginsChanged: {
      statuses: InstanceStatuses,
      locals: Schema.Array(LocalPlugin),
      routes: Schema.Record(Schema.String, Route),
    },
    ReportRequested: {},
    StopRequested: {},
  },
});
