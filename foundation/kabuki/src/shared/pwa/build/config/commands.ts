import { Option, Schema } from 'effect';

export const COMMAND_KEY = '__pwaToolkit';
const Envelope = { [COMMAND_KEY]: Schema.Literal(1) } as const;

const Paths = Schema.Array(Schema.String);

/** A file a worker's version holds, and its size in bytes. */
export const VersionFile = Schema.Struct({
  url: Schema.String,
  bytes: Schema.Number,
});
export type VersionFile = typeof VersionFile.Type;

export const Command = Schema.Union([
  Schema.Struct({ ...Envelope, type: Schema.Literal('SKIP_WAITING') }),
  Schema.Struct({
    ...Envelope,
    type: Schema.Literal('kabuki:pages:cache'),
    paths: Paths,
  }),
  Schema.Struct({
    ...Envelope,
    type: Schema.Literal('kabuki:pages:drop'),
    paths: Schema.Union([Paths, Schema.Literal('all')]),
  }),
  Schema.Struct({ ...Envelope, type: Schema.Literal('kabuki:pages:list') }),
  Schema.Struct({ ...Envelope, type: Schema.Literal('kabuki:version') }),
]);
export type Command = typeof Command.Type;
export type CommandType = Command['type'];

export type CommandBody = Command extends infer C
  ? C extends Command
    ? Omit<C, typeof COMMAND_KEY>
    : never
  : never;

export const CommandReply = Schema.Union([
  Schema.Struct({ ...Envelope, type: Schema.Literal('DONE') }),
  Schema.Struct({
    ...Envelope,
    type: Schema.Literal('FAILED'),
    message: Schema.String,
  }),
  Schema.Struct({
    ...Envelope,
    type: Schema.Literal('kabuki:pages:cached'),
    cached: Paths,
    failed: Paths,
  }),
  Schema.Struct({
    ...Envelope,
    type: Schema.Literal('kabuki:pages:kept'),
    paths: Paths,
  }),
  Schema.Struct({
    ...Envelope,
    type: Schema.Literal('kabuki:version'),
    buildId: Schema.String,
    builtAt: Schema.optional(Schema.String),
    downloadedAt: Schema.optional(Schema.String),
    files: Schema.Array(VersionFile),
  }),
]);
export type CommandReply = typeof CommandReply.Type;

export const makeCommand = (body: 'SKIP_WAITING' | CommandBody): Command =>
  typeof body === 'string'
    ? { [COMMAND_KEY]: 1, type: body }
    : ({ [COMMAND_KEY]: 1, ...body } as Command);

export const commandReply = {
  done: (): CommandReply => ({ [COMMAND_KEY]: 1, type: 'DONE' }),
  failed: (message: string): CommandReply => ({
    [COMMAND_KEY]: 1,
    type: 'FAILED',
    message,
  }),
  cached: (
    cached: ReadonlyArray<string>,
    failed: ReadonlyArray<string>,
  ): CommandReply => ({
    [COMMAND_KEY]: 1,
    type: 'kabuki:pages:cached',
    cached,
    failed,
  }),
  kept: (paths: ReadonlyArray<string>): CommandReply => ({
    [COMMAND_KEY]: 1,
    type: 'kabuki:pages:kept',
    paths,
  }),
  version: (version: {
    readonly buildId: string;
    readonly builtAt: string;
    readonly downloadedAt: string | null;
    readonly files: ReadonlyArray<VersionFile>;
  }): CommandReply => ({
    [COMMAND_KEY]: 1,
    type: 'kabuki:version',
    buildId: version.buildId,
    builtAt: version.builtAt,
    ...(version.downloadedAt !== null && {
      downloadedAt: version.downloadedAt,
    }),
    files: version.files,
  }),
};

export const Progress = Schema.Struct({
  ...Envelope,
  type: Schema.Literal('kabuki:progress'),
  buildId: Schema.String,
  done: Schema.Number,
  total: Schema.Number,
});
export type Progress = typeof Progress.Type;

export const makeProgress = (
  buildId: string,
  done: number,
  total: number,
): Progress => ({
  [COMMAND_KEY]: 1,
  type: 'kabuki:progress',
  buildId,
  done,
  total,
});

export const isCommandEnvelope = (data: unknown): boolean =>
  typeof data === 'object' && data !== null && COMMAND_KEY in data;

const decodeCommand = Schema.decodeUnknownOption(Command);
const decodeReply = Schema.decodeUnknownOption(CommandReply);

export const matchCommand = (data: unknown): Option.Option<Command> =>
  isCommandEnvelope(data) ? decodeCommand(data) : Option.none();

export const matchCommandReply = (data: unknown): Option.Option<CommandReply> =>
  isCommandEnvelope(data) ? decodeReply(data) : Option.none();

const decodeProgress = Schema.decodeUnknownOption(Progress);

export const matchProgress = (data: unknown): Option.Option<Progress> =>
  isCommandEnvelope(data) ? decodeProgress(data) : Option.none();
