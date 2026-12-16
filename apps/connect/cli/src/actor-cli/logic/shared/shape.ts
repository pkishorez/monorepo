import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Provider } from '@kestack/connect-plugin-contract/shared';
import {
  ComputerKind,
  ReportedPlugin,
} from '@kestack/connect-plugin-contract/shared';
import { PluginRun } from '@kestack/connect-cloud-contract/heartbeat';
import { Control } from '../../../services/control/contract/index.js';
import { Heartbeat } from '../../../services/heartbeat/contract/index.js';
import { SignIn } from '../../../services/sign-in/contract/index.js';
import { Store } from '../../../services/store/contract/index.js';

export const Connection = Schema.Struct({
  name: Schema.String,
  computerName: Schema.String,
  cloud: Schema.String,
  version: Schema.String,
  kind: ComputerKind,
});

export const TunnelSettings = Schema.Struct({
  port: Schema.Finite,
  reachEvery: Schema.Finite,
  rotateKeyEvery: Schema.Finite,
});

export const Settings = Schema.Struct({
  heartbeatEvery: Schema.Finite,
  firstRetryAfter: Schema.Finite,
  releasesEvery: Schema.Finite,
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
  Updating: {},
  Failed: { reason: Schema.String },
});
export type Why = typeof Why.Type;

const Route = Schema.Struct({
  folder: Schema.String,
  port: Schema.NullOr(Schema.Finite),
  token: Schema.NullOr(Schema.String),
});

const Reported = Schema.Record(Schema.String, ReportedPlugin);

const Routes = Schema.Record(Schema.String, Route);

export const CliShape = Actor.define('Cli', {
  description:
    'One Computer on this machine: signed in, known to Cloud, reachable through its Tunnel, and running its Plugins',
  requires: [SignIn, Store, Heartbeat, Control],
  input: Input,
  model: {
    ...Input.fields,
    address: Schema.NullOr(Address),
    runs: Schema.Array(PluginRun),
    plugins: Reported,
    routes: Routes,
    reportsAsked: Schema.Finite,
    restartsAsked: Schema.Record(Schema.String, Schema.Finite),
    updateAskedAt: Schema.NullOr(Schema.Finite),
    answeredAt: Schema.NullOr(Schema.Finite),
    off: Schema.Array(Provider),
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
    PluginsListed: { plugins: Schema.Array(PluginRun) },
    TunnelAddressChanged: Address,
    TunnelFailed: { reason: Schema.String },
    PluginsChanged: { plugins: Reported, routes: Routes },
    ReportRequested: {},
    RestartAsked: { plugin: Schema.String },
    AgentsOffChanged: { off: Schema.Array(Provider) },
    StopRequested: {},
    UpdateAsked: {},
    RestartDue: {},
  },
});
