import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  Instance,
  InstanceStatuses,
  ListedComputer,
  PluginStatus,
} from '../../../server/rpc/heartbeat/contract/index.js';
import { CustomManifest } from '../../../server/rpc/computer/contract/index.js';
import { HostStatus } from '../../../server/rpc/host/contract/index.js';
import { Cloud } from '../../../services/cloud/contract/index.js';
import { Computer } from '../../../services/computer/contract/index.js';
import { Control } from '../../../services/control/contract/index.js';
import { Plugins } from '../../../services/plugins/contract/index.js';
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

const Place = Schema.Struct({ port: Schema.Finite, token: Schema.String });

export const FoundCustom = Schema.Struct({
  manifest: CustomManifest,
  hash: Schema.String,
  page: Schema.String,
  file: Schema.String,
  pageFile: Schema.String,
});
export type FoundCustom = typeof FoundCustom.Type;

export const ConnectShape = Actor.define('Connect', {
  description:
    'One Computer on this machine: signed in, reachable through its Tunnel, running the Instances Connect Cloud lists for it and the Custom Plugins in its own folder',
  requires: [SignIn, Store, Cloud, Control, Computer, Plugins],
  input: Input,
  model: {
    ...Input.fields,
    address: Schema.NullOr(Address),
    instances: Schema.Record(Schema.String, Instance),
    refused: Schema.Record(Schema.String, Schema.String),
    statuses: InstanceStatuses,
    computers: Schema.Array(ListedComputer),
    answeredAt: Schema.NullOr(Schema.Finite),
    checkedAt: Schema.Finite,
    restarts: Schema.Record(Schema.String, Schema.Finite),
    reportsAsked: Schema.Finite,
    signIn: Schema.Struct({
      at: Schema.NullOr(Schema.Finite),
      refusals: Schema.Finite,
    }),
    hostPort: Schema.NullOr(Schema.Finite),
    places: Schema.Record(Schema.String, Place),
    said: Schema.Record(Schema.String, HostStatus),
    customs: Schema.Array(FoundCustom),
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
    CustomsFound: { customs: Schema.Array(FoundCustom) },
    CloudAnswered: { computers: Schema.Array(ListedComputer) },
    AnswerAged: {},
    TunnelAddressChanged: Address,
    TunnelFailed: { reason: Schema.String },
    HostOpened: { port: Schema.Finite },
    InstancePrepared: {
      key: Schema.String,
      port: Schema.Finite,
      token: Schema.String,
    },
    StatusSet: { key: Schema.String, status: HostStatus },
    StatusChanged: { key: Schema.String, status: PluginStatus },
    ReportRequested: {},
    RestartRequested: { plugin: Schema.String, name: Schema.String },
    StopRequested: {},
  },
});
