import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PluginStatus, PluginUses, StatusKind } from '@kestack/connect-plugin';
import {
  Runner,
  Version,
} from '../../../../../../../server/rpc/heartbeat/contract/index.js';
import { HostStatus } from '@kestack/connect-plugin/host';
import { Plugins } from '../../../../../../../services/plugins/contract/index.js';

const Input = Schema.Struct({
  plugin: Schema.String,
  version: Version,
  runner: Runner,
  running: Schema.Boolean,
  computer: Schema.String,
  cli: Schema.String,
  assets: Schema.String,
  home: Schema.Struct({ data: Schema.String, log: Schema.String }),
});

export const READY_WITHIN = '1 minute';

const Log = Schema.Array(Schema.String);

const Place = {
  port: Schema.Finite,
  token: Schema.String,
  uses: PluginUses,
};

export const PluginShape = Actor.define('Plugin', {
  description:
    'One Plugin at one Version: prepared, started by its Runner, ready, or Failed until the User restarts it',
  requires: [Plugins],
  input: Input,
  props: {
    hostPort: Schema.NullOr(Schema.Finite),
    said: Schema.NullOr(HostStatus),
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
    Stopped: {},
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
