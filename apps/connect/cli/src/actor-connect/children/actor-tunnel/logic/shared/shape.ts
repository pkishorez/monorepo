import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PluginUses } from '@kestack/connect-plugin';
import { Cloudflared } from '../../../../../services/cloudflared/contract/index.js';
import { Server } from '../../../../../services/server/contract/index.js';

export const InstanceRoute = Schema.Struct({
  hash: Schema.String,
  port: Schema.NullOr(Schema.Finite),
  token: Schema.NullOr(Schema.String),
  uses: PluginUses,
  local: Schema.Boolean,
});

const Input = Schema.Struct({
  port: Schema.Finite,
  origins: Schema.Array(Schema.String),
  reachEvery: Schema.Finite,
  rotateKeyEvery: Schema.Finite,
});

export const TunnelShape = Actor.define('Tunnel', {
  description:
    "The Computer's address: its local port, its Key, and the Cloudflare tunnel that reaches the port from outside",
  requires: [Server, Cloudflared],
  input: Input,
  props: {
    routes: Schema.Record(Schema.String, InstanceRoute),
    computer: Schema.String,
    computerId: Schema.String,
  },
  model: {
    settings: Input,
    listening: Schema.NullOr(Schema.Finite),
    key: Schema.String,
    previousKey: Schema.NullOr(Schema.String),
    opening: Schema.Finite,
    unreachable: Schema.Finite,
  },
  state: {
    SettingUp: {},
    Active: { url: Schema.String, reachable: Schema.NullOr(Schema.Boolean) },
  },
  message: {
    PortOpened: { port: Schema.Finite, key: Schema.String },
    PortFailed: { reason: Schema.String },
    TunnelUp: { url: Schema.String },
    TunnelDown: {},
    TunnelReachable: {},
    TunnelUnreachable: {},
    KeyRotated: { key: Schema.String },
    KeyGraceEnded: { key: Schema.String },
  },
  emits: {
    TunnelAddressChanged: {
      url: Schema.NullOr(Schema.String),
      key: Schema.String,
    },
    TunnelFailed: { reason: Schema.String },
  },
});
