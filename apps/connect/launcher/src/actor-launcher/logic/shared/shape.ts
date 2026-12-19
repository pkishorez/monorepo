import { Schema } from 'effect';
import { Accounts } from '@kestack/auth-toolkit/client';
import { DeviceSignIn } from '@kestack/auth-toolkit/client/device';
import { Downloads, Folder } from '@kestack/cli-platform';
import { Actor } from '@kestack/kabuki';
import { Cloud } from '../../../services/cloud/contract/index.ts';
import { ConnectProcess } from '../../../services/connect-process/contract/index.ts';

export const Pace = Schema.Struct({
  check: Schema.Finite,
  again: Schema.Finite,
  restart: Schema.Finite,
});

export const Release = Schema.Struct({
  version: Schema.String,
  url: Schema.String,
  sha256: Schema.String,
});

export const Status = Schema.Struct({
  version: Schema.String,
  status: Schema.String,
  why: Schema.NullOr(Schema.String),
});

export const SignIn = Schema.Struct({
  id: Schema.String,
  email: Schema.String,
});

export const InstalledFile = {
  name: 'installed.json',
  schema: Schema.Struct({ release: Schema.NullOr(Release) }),
  default: { release: null },
};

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

const Downloaded = Schema.Struct({
  ...Release.fields,
  file: Schema.String,
});

const Attempt = Schema.Struct({
  number: Schema.Finite,
  after: Schema.Finite,
});

const Input = {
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
    wanted: Schema.NullOr(Release),
    downloaded: Schema.NullOr(Downloaded),
    downloadFailed: Schema.NullOr(Schema.String),
    connect: Schema.NullOr(Status),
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
    Outdated: {
      signIn: SignIn,
      why: Schema.String,
      version: Schema.NullOr(Schema.String),
    },
    SigningOut: { why: Schema.String },
  },
  message: {
    Recovered: {
      computerId: Schema.String,
      downloaded: Schema.NullOr(Downloaded),
      signIn: Schema.NullOr(SignIn),
    },
    SignInChanged: {},
    LookFailed: {},
    VersionExpected: { release: Release, told: Schema.NullOr(Schema.String) },
    LauncherOutdated: {
      why: Schema.String,
      version: Schema.NullOr(Schema.String),
      told: Schema.NullOr(Schema.String),
    },
    StopAsked: { why: Schema.String },
    CloudNotReached: {},
    Downloaded: { downloaded: Downloaded },
    DownloadFailed: { why: Schema.String },
    ConnectChanged: { status: Status },
    SignedOutHere: {},
    SignOutFailed: {},
    CheckAsked: Schema.Struct({}).annotate({
      title: 'Check with Cloud',
      description:
        'Asks Cloud now which Connect this Computer should run, or whether it should stop.',
    }),
  },
  operations: { checkWithCloud: { result: Schema.Void } },
});

export type Attempt = typeof Attempt.Type;
export type Pace = typeof Pace.Type;
export type Release = typeof Release.Type;
export type Status = typeof Status.Type;
