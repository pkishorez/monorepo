import { Schema } from 'effect';
import { CheckedAbout } from '@kestack/connect-contracts/compatibility';
import { Actor } from '@kestack/kabuki';
import { Cloud } from '../services/cloud/contract/index.ts';
import { Launcher } from '../services/launcher/contract/index.ts';
import { Tunnel } from '../services/tunnel/contract/index.ts';

const Pace = Schema.Struct({ again: Schema.Finite, longest: Schema.Finite });

const Input = {
  computerId: Schema.String,
  name: Schema.String,
  version: Schema.String,
  connect: Schema.String,
  pace: Pace,
};

const Tries = Schema.Struct({
  cloud: Schema.Finite,
  launcher: Schema.Finite,
  tell: Schema.Finite,
  check: Schema.Finite,
});

export const ServerShape = Actor.define('Server', {
  description:
    'Connect on this Computer: reachable through a tunnel, and known to Cloud',
  requires: [Cloud, Launcher, Tunnel],
  input: Input,
  model: {
    ...Input,
    cloud: Schema.NullOr(CheckedAbout),
    launcher: Schema.NullOr(CheckedAbout),
    tunnel: Schema.Finite,
    told: Schema.NullOr(Schema.String),
    tries: Tries,
  },
  state: {
    Starting: {},
    Outdated: { why: Schema.String },
    Connecting: { tries: Schema.Finite, why: Schema.NullOr(Schema.String) },
    Online: { address: Schema.String },
    Stopping: { why: Schema.String },
  },
  message: {
    CloudReached: { part: CheckedAbout },
    CloudNotReached: {},
    LauncherReached: { part: CheckedAbout },
    LauncherNotReached: {},
    TunnelOpened: { address: Schema.String },
    TunnelFailed: { why: Schema.String },
    TunnelClosed: { why: Schema.String },
    Told: { told: Schema.String },
    TellFailed: {},
    StopAsked: { why: Schema.String },
    CheckedWithCloud: {},
    CheckFailed: {},
  },
});

export type Pace = typeof Pace.Type;
