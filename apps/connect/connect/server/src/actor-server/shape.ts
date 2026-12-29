import { Schema } from 'effect';
import {
  ComputerSeen,
  WantedApp,
} from '@kestack/connect-contracts/cloud-server/for-connect-server';
import { CheckedAbout } from '@kestack/connect-contracts/compatibility';
import { Actor } from '@kestack/kabuki';
import { Cloud } from '../services/cloud/contract/index.ts';
import { Launcher } from '../services/launcher/contract/index.ts';
import { Tunnel } from '../services/tunnel/contract/index.ts';

const Pace = Schema.Struct({ again: Schema.Finite, longest: Schema.Finite });

const Input = {
  computerId: Schema.String,
  sha256: Schema.String,
  connect: Schema.String,
  pace: Pace,
};

const Tries = Schema.Struct({
  cloud: Schema.Finite,
  launcher: Schema.Finite,
  check: Schema.Finite,
});

const CheckIn = Schema.Struct({
  number: Schema.Finite,
  after: Schema.Finite,
  tries: Schema.Finite,
});

const Computer = Schema.Struct({
  ...ComputerSeen.fields,
  status: Schema.TaggedUnion({
    Online: {
      address: Schema.String,
      key: Schema.Redacted(Schema.String),
    },
    Away: {},
  }),
});

const Computers = Schema.Array(Computer);

export const ServerShape = Actor.define('Server', {
  description:
    'Connect on this Computer: reachable through a tunnel, known to Cloud, and running the Apps Cloud wants on it',
  requires: [Cloud, Launcher, Tunnel],
  input: Input,
  model: {
    ...Input,
    cloud: Schema.NullOr(CheckedAbout),
    launcher: Schema.NullOr(CheckedAbout),
    tunnel: Schema.Finite,
    wanted: Schema.NullOr(Schema.Array(WantedApp)),
    computers: Computers,
    told: Schema.NullOr(Schema.String),
    checkIn: CheckIn,
    asked: Schema.Finite,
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
    CheckedIn: {
      told: Schema.String,
      wanted: Schema.Array(WantedApp),
      computers: Computers,
    },
    CheckInAsked: {},
    UpdateAsked: { told: Schema.String },
    NotCheckedIn: {},
    StopAsked: { why: Schema.String },
    CheckedWithCloud: {},
    CheckFailed: {},
    CheckAsked: {},
  },
  operations: {
    checkWithCloud: { result: Schema.Void },
    checkIn: { result: Schema.Void },
  },
});

export type CheckIn = typeof CheckIn.Type;
export type Computer = typeof Computer.Type;
export type Pace = typeof Pace.Type;
