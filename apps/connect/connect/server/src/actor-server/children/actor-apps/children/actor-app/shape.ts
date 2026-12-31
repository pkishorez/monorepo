import { Schema } from 'effect';
import { McpSchema } from 'effect/ai';
import { Processes } from '@kestack/cli-platform';
import { Actor } from '@kestack/kabuki';
import { AppFiles } from '../../../../../services/app-files/contract/index.ts';
import { AppKeys } from '../../../../../services/app-keys/contract/index.ts';
import { AppTools } from '../../../../../services/app-tools/contract/index.ts';

const Pace = Schema.Struct({ again: Schema.Finite, longest: Schema.Finite });

export const Sha256 = Schema.String.annotate({ examples: ['aaaa', 'bbbb'] });

const AppDownload = Schema.Struct({
  url: Schema.NullOr(Schema.String),
  sha256: Sha256,
});

const Start = Schema.Finite.annotate({ examples: [1, 2] });
const Why = Schema.String.annotate({
  examples: ['todos stopped by itself (1)'],
});

export const Tools = Schema.Array(McpSchema.Tool);

const Input = {
  id: Schema.String,
  connect: Schema.String,
  pace: Pace,
  startsBefore: Start,
};

export const AppStatus = Schema.Union([
  Schema.TaggedStruct('Starting', {
    sha256: Sha256,
    start: Schema.Finite,
  }),
  Schema.TaggedStruct('Running', {
    sha256: Sha256,
    start: Schema.Finite,
    tools: Schema.NullOr(Tools),
  }),
  Schema.TaggedStruct('Crashed', {
    sha256: Sha256,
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
  requires: [AppFiles, AppKeys, AppTools, Processes],
  input: Input,
  props: {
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
      sha256: Sha256,
      file: Schema.String,
      start: Schema.Finite,
      port: Schema.NullOr(Schema.Finite),
    },
    Running: {
      sha256: Sha256,
      file: Schema.String,
      start: Schema.Finite,
      port: Schema.Finite,
      since: Schema.Finite,
      tools: Schema.NullOr(Tools),
    },
    Crashed: {
      sha256: Sha256,
      file: Schema.String,
      why: Schema.String,
    },
  },
  message: {
    Downloaded: { sha256: Sha256, file: Schema.String },
    DownloadFailed: { sha256: Sha256, why: Why },
    Launched: { start: Start, port: Schema.Finite },
    Subscribed: { start: Start },
    ToolsListed: { start: Start, tools: Tools },
    Reported: { start: Start, why: Why },
    Ended: { start: Start, why: Why },
    RestartWaited: {},
  },
  emits: {
    Changed: { status: AppStatus },
    NotDownloaded: { sha256: Sha256, why: Why },
  },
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
