import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  HostStatus,
  PluginStatus,
  Runner as Kind,
  StatusKind,
} from '@kestack/connect-protocol/heartbeat';
import { Runner } from '../../../../../../../services/runner/contract/index.js';
import { Store } from '../../../../../../../services/store/contract/index.js';

const Input = Schema.Struct({
  plugin: Schema.String,
  version: Schema.String,
  folder: Schema.String,
  minCli: Schema.String,
  tables: Schema.NullOr(Schema.String),
  fresh: Schema.Boolean,
  runner: Kind,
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

const Log = Schema.Array(Schema.String);

const Place = { port: Schema.Finite, token: Schema.String };

export const PluginShape = Actor.define('Plugin', {
  description:
    'One Plugin at one Release: prepared, started by its Runner, ready, or Failed until the User restarts it',
  requires: [Runner, Store],
  input: Input,
  props: {
    hostPort: Schema.NullOr(Schema.Finite),
    said: Schema.NullOr(HostStatus),
    credential: Schema.String,
  },
  model: {
    ...Input.fields,
    port: Schema.NullOr(Schema.Finite),
    token: Schema.NullOr(Schema.String),
    readyAt: Schema.NullOr(Schema.Finite),
  },
  state: {
    Preparing: {},
    Starting: { line: Schema.NullOr(Schema.String), kind: StatusKind },
    Ready: { line: Schema.NullOr(Schema.String), kind: StatusKind },
    Failed: { why: Schema.String, log: Log },
  },
  message: {
    Prepared: Place,
    StartFailed: { why: Schema.String },
    StatusSet: { status: HostStatus, log: Log },
    Exited: { code: Schema.NullOr(Schema.Finite), log: Log },
    TimedOut: { log: Log },
  },
  emits: {
    Prepared: Place,
    StatusChanged: { status: PluginStatus },
  },
});
