import { Schema } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { DeviceSignIn } from '@kestack/auth-toolkit/client/device';
import { Downloads, Folder } from '@kestack/cli-platform';
import { ToolsAddress } from '@kestack/connect-contracts/launcher/for-connect-server';
import { Actor } from '@kestack/kabuki';
import { Cloud } from '../../services/cloud/contract/index.ts';
import { ConnectProcess } from '../services/connect-process/contract/index.ts';

export const Pace = Schema.Struct({
  check: Schema.Finite,
  again: Schema.Finite,
  restart: Schema.Finite,
});

export const Release = Schema.Struct({
  url: Schema.String,
  sha256: Schema.String,
});

export const Status = Schema.Struct({
  status: Schema.String,
  why: Schema.NullOr(Schema.String),
});

export const SignIn = Schema.Struct({
  id: Schema.String,
  userId: Schema.String,
  email: Schema.String,
});

const Asked = Schema.Literals(['Run', 'Stop']);

export const ConnectFile = {
  name: 'connect.json',
  schema: Schema.Struct({ asked: Asked, release: Schema.NullOr(Release) }),
  default: { asked: 'Run', release: null },
} as const;

export const ComputerFile = {
  name: 'computer.json',
  schema: Schema.Struct({ id: Schema.NullOr(Schema.String) }),
  default: { id: null },
};

export const StatusFile = {
  name: 'status.json',
  schema: Schema.Struct({ connect: Schema.NullOr(Status) }),
  default: { connect: null },
};

export const ToolsFile = {
  name: 'tools.json',
  schema: Schema.Struct({ connect: Schema.NullOr(ToolsAddress) }),
  default: { connect: null },
};

const Downloaded = Schema.Struct({
  ...Release.fields,
  file: Schema.String,
});

const Attempt = Schema.Struct({
  number: Schema.Finite,
  after: Schema.Finite,
});

const Input = {
  name: Schema.String,
  version: Schema.String,
  cloud: Schema.String,
  launcher: Schema.String,
  key: Schema.String,
  environment: Schema.String,
  pace: Pace,
};

export const LauncherShape = Actor.define('Launcher', {
  description:
    'Keeps this Computer signed in, and the Connect its User chose running on it',
  requires: [Accounts, Cloud, ConnectProcess, DeviceSignIn, Downloads, Folder],
  input: Input,
  model: {
    ...Input,
    computerId: Schema.NullOr(Schema.String),
    asked: Asked,
    wanted: Schema.NullOr(Release),
    downloaded: Schema.NullOr(Downloaded),
    downloadFailed: Schema.NullOr(Schema.String),
    outdated: Schema.NullOr(Schema.String),
    connect: Schema.NullOr(Status),
    tools: Schema.NullOr(ToolsAddress),
    told: Schema.NullOr(Schema.String),
    look: Attempt,
    checkIn: Attempt,
    download: Attempt,
    signOut: Attempt,
  },
  state: {
    Recovering: { why: Schema.NullOr(Schema.String) },
    SignedOut: { why: Schema.NullOr(Schema.String) },
    SignedIn: { signIn: SignIn },
    SigningOut: { why: Schema.String },
  },
  message: {
    Recovered: {
      computerId: Schema.NullOr(Schema.String),
      asked: Asked,
      downloaded: Schema.NullOr(Downloaded),
      signIn: Schema.NullOr(SignIn),
    },
    SignInChanged: {},
    LookFailed: {},
    RunAsked: { release: Release, told: Schema.NullOr(Schema.String) },
    LauncherOutdated: {
      why: Schema.String,
      told: Schema.NullOr(Schema.String),
    },
    StopAsked: { told: Schema.NullOr(Schema.String) },
    SignOutAsked: { why: Schema.String },
    CloudNotReached: {},
    Downloaded: { downloaded: Downloaded },
    DownloadFailed: { why: Schema.String },
    ConnectChanged: { status: Status },
    ToolsOffered: { tools: ToolsAddress },
    SignedOutHere: {},
    SignOutFailed: {},
    CheckAsked: Schema.Struct({}).annotate({
      title: 'Check with Cloud',
      description:
        'Asks Cloud now which Connect this Computer should run, or whether to stop or sign out.',
    }),
  },
  operations: {
    checkWithCloud: { result: Schema.Void },
    offerTools: { args: ToolsAddress.fields, result: Schema.Void },
  },
});

export type Attempt = typeof Attempt.Type;
export type Pace = typeof Pace.Type;
export type Release = typeof Release.Type;
export type Status = typeof Status.Type;
export type SignIn = typeof SignIn.Type;
