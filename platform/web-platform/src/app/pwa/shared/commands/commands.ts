import { Option, Schema } from 'effect';

export const COMMAND_KEY = '__pwaToolkit';
const Envelope = { [COMMAND_KEY]: Schema.Literal(1) } as const;

export const Command = Schema.Struct({
  ...Envelope,
  type: Schema.Literal('SKIP_WAITING'),
});
export type Command = typeof Command.Type;
export type CommandType = Command['type'];

export const CommandReply = Schema.Union([
  Schema.Struct({ ...Envelope, type: Schema.Literal('DONE') }),
  Schema.Struct({
    ...Envelope,
    type: Schema.Literal('FAILED'),
    message: Schema.String,
  }),
]);
export type CommandReply = typeof CommandReply.Type;

export const makeCommand = (type: CommandType): Command => ({
  [COMMAND_KEY]: 1,
  type,
});

export const commandReply = {
  done: (): CommandReply => ({ [COMMAND_KEY]: 1, type: 'DONE' }),
  failed: (message: string): CommandReply => ({
    [COMMAND_KEY]: 1,
    type: 'FAILED',
    message,
  }),
};

export const isCommandEnvelope = (data: unknown): boolean =>
  typeof data === 'object' && data !== null && COMMAND_KEY in data;

const decodeCommand = Schema.decodeUnknownOption(Command);
const decodeReply = Schema.decodeUnknownOption(CommandReply);

export const matchCommand = (data: unknown): Option.Option<Command> =>
  isCommandEnvelope(data) ? decodeCommand(data) : Option.none();

export const matchCommandReply = (data: unknown): Option.Option<CommandReply> =>
  isCommandEnvelope(data) ? decodeReply(data) : Option.none();
