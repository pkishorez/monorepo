import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  PluginStatus,
  Release,
} from '../../../../../server/rpc/heartbeat/contract/index.js';
import { Directory } from '../../../../../server/rpc/host/contract/index.js';
import { Host } from '../../../../../services/host/contract/index.js';
import { Plugins } from '../../../../../services/plugins/contract/index.js';

const Input = Schema.Struct({
  name: Schema.String,
  release: Release,
  home: Schema.Struct({
    folders: Schema.Struct({
      data: Schema.String,
      state: Schema.String,
      cache: Schema.String,
    }),
    socket: Schema.String,
    host: Schema.String,
    logFile: Schema.String,
  }),
});

const Log = Schema.Array(Schema.String);

export const PluginShape = Actor.define('Plugin', {
  description:
    'One Plugin at one Release: downloaded, started, ready, or Failed until the User restarts it',
  requires: [Plugins, Host],
  input: Input,
  props: {
    computer: Schema.Struct({ id: Schema.String, name: Schema.String }),
    directory: Directory,
  },
  model: {
    ...Input.fields,
    readyAt: Schema.NullOr(Schema.Finite),
  },
  state: {
    Downloading: {},
    Starting: { step: Schema.NullOr(Schema.String) },
    Ready: {},
    Failed: { why: Schema.String, log: Log },
  },
  message: {
    PluginDownloaded: {},
    PluginStep: { step: Schema.String },
    PluginReady: {},
    PluginFailed: { why: Schema.String, log: Log },
  },
  emits: {
    StatusChanged: { name: Schema.String, status: PluginStatus },
  },
});
