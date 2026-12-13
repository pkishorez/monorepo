import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  HostStatus,
  PluginStatus,
  Runner as Kind,
  StatusKind,
} from '@kestack/connect-protocol/heartbeat';
import { Runner } from '../../../../../../../services/runner/contract/index.js';
import { Secrets } from '../../../../../../../services/secrets/contract/index.js';
import { Store } from '../../../../../../../services/store/contract/index.js';

const Input = Schema.Struct({
  plugin: Schema.String,
  version: Schema.String,
  folder: Schema.String,
  minCli: Schema.String,
  checks: Schema.Boolean,
  tables: Schema.NullOr(Schema.String),
  keys: Schema.Array(Schema.String),
  fresh: Schema.Boolean,
  runner: Schema.NullOr(Kind),
  computer: Schema.String,
  computerId: Schema.String,
  cli: Schema.String,
  home: Schema.Struct({
    folder: Schema.String,
    data: Schema.String,
    log: Schema.String,
  }),
});

export const READY_WITHIN = '1 minute';

export const RESTARTS_AFTER = ['1 second', '5 seconds', '30 seconds'] as const;

const Log = Schema.Array(Schema.String);

const Place = { port: Schema.Finite, token: Schema.String };

export const PluginShape = Actor.define('Plugin', {
  description:
    'One Plugin at one Release: prepared, started by its Runner, ready, started again after a crash, or Failed until the User reloads it or what its setup needs is there',
  requires: [Runner, Store, Secrets],
  input: Input,
  props: {
    hostPort: Schema.NullOr(Schema.Finite),
    said: Schema.NullOr(
      Schema.Struct({ token: Schema.String, status: HostStatus }),
    ),
    credential: Schema.String,
  },
  model: {
    ...Input.fields,
    port: Schema.NullOr(Schema.Finite),
    token: Schema.NullOr(Schema.String),
    readyAt: Schema.NullOr(Schema.Finite),
    crashes: Schema.Finite,
  },
  state: {
    Preparing: {},
    Starting: { line: Schema.NullOr(Schema.String), kind: StatusKind },
    Ready: { line: Schema.NullOr(Schema.String), kind: StatusKind },
    Crashed: { why: Schema.String, log: Log },
    Failed: { why: Schema.String, log: Log, setup: Schema.Boolean },
  },
  message: {
    Prepared: Place,
    SetupFailed: { missing: Schema.Array(Schema.String) },
    SetupPassed: {},
    StartFailed: { why: Schema.String },
    StatusSet: { status: HostStatus, log: Log },
    Exited: { code: Schema.NullOr(Schema.Finite), log: Log },
    TimedOut: { log: Log },
    RestartDue: {},
  },
  emits: {
    Prepared: Place,
    StatusChanged: { status: PluginStatus },
  },
});
