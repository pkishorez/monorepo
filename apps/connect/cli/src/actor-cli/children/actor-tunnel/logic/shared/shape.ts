import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ReportedPlugin } from '@kestack/connect-plugin-contract/shared';
import { Cloudflared } from '../../../../../services/cloudflared/contract/index.js';
import { Server } from '../../../../../services/server/contract/index.js';

const PluginRoute = Schema.Struct({
  folder: Schema.String,
  port: Schema.NullOr(Schema.Finite),
  token: Schema.NullOr(Schema.String),
});

const Input = Schema.Struct({
  port: Schema.Finite,
  reachEvery: Schema.Finite,
  rotateKeyEvery: Schema.Finite,
});

export const TunnelShape = Actor.define('Tunnel', {
  description:
    "The Computer's address: its local port, which takes only what Cloud signed with the Computer Key, and the Cloudflare tunnel that reaches the port from outside",
  requires: [Server, Cloudflared],
  input: Input,
  props: {
    routes: Schema.Record(Schema.String, PluginRoute),
    plugins: Schema.Record(Schema.String, ReportedPlugin),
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
    RestartAsked: { plugin: Schema.String },
    ReportAsked: {},
  },
  emits: {
    TunnelAddressChanged: {
      url: Schema.NullOr(Schema.String),
      key: Schema.String,
    },
    TunnelFailed: { reason: Schema.String },
    RestartAsked: { plugin: Schema.String },
    ReportAsked: {},
  },
});
