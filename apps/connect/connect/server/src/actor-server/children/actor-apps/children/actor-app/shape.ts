import { Schema } from 'effect';
import { Processes } from '@kestack/cli-platform';
import { AppVersion } from '@kestack/connect-contracts/cloud-server/for-connect-server';
import { Actor } from '@kestack/kabuki';
import { AppFiles } from '../../../../../services/app-files/contract/index.ts';
import { AppKeys } from '../../../../../services/app-keys/contract/index.ts';

const Pace = Schema.Struct({ again: Schema.Finite, longest: Schema.Finite });

export const AppDownload = Schema.Struct({
  url: Schema.String,
  sha256: Schema.String,
});

const Version = AppVersion.annotate({ examples: ['1.4.0', '1.5.0'] });
const Start = Schema.Finite.annotate({ examples: [1, 2] });
const Why = Schema.String.annotate({
  examples: ['todos stopped by itself (1)'],
});

const Input = {
  id: Schema.String,
  connect: Schema.String,
  pace: Pace,
  startsBefore: Start,
};

export const AppStatus = Schema.Union([
  Schema.TaggedStruct('Starting', {
    version: Version,
    start: Schema.Finite,
  }),
  Schema.TaggedStruct('Running', {
    version: Version,
    start: Schema.Finite,
  }),
  Schema.TaggedStruct('Crashed', {
    version: Version,
    why: Schema.String,
  }),
]);

const Setup = Schema.Struct({
  port: Schema.Finite,
  key: Schema.String,
  dataFolder: Schema.String,
});

export const Refused = Schema.TaggedStruct('Refused', {
  why: Schema.String,
});

export const AppShape = Actor.define('App', {
  description:
    "One App's server on this Computer: downloaded, started, and started again when it ends",
  requires: [AppFiles, AppKeys, Processes],
  input: Input,
  props: {
    version: Version,
    manifest: AppDownload,
    server: AppDownload,
  },
  model: {
    ...Input,
    starts: Schema.Finite,
    downloads: Schema.Finite,
    crashes: Schema.Finite,
    reported: Schema.NullOr(Schema.String),
  },
  state: {
    Downloading: {},
    Starting: {
      version: Version,
      file: Schema.String,
      start: Schema.Finite,
      port: Schema.NullOr(Schema.Finite),
    },
    Running: {
      version: Version,
      file: Schema.String,
      start: Schema.Finite,
      port: Schema.Finite,
      since: Schema.Finite,
    },
    Crashed: {
      version: Version,
      file: Schema.String,
      why: Schema.String,
    },
  },
  message: {
    Downloaded: { version: Version, file: Schema.String },
    DownloadFailed: { why: Why },
    Launched: { start: Start, port: Schema.Finite },
    Subscribed: { start: Start },
    Reported: { start: Start, why: Why },
    Ended: { start: Start, why: Why },
    RestartWaited: {},
  },
  emits: { Changed: { status: AppStatus } },
  operations: {
    setup: { args: { pass: Schema.String }, stream: Setup, error: Refused },
    report: {
      args: { pass: Schema.String, why: Schema.String },
      result: Schema.Void,
      error: Refused,
    },
  },
});

export const STEADY_AFTER = 10 * 60 * 1000;

export type AppStatus = typeof AppStatus.Type;
