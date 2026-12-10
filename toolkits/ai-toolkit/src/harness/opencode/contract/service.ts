import { Context, type Effect, type Stream } from 'effect';
import type { NotLive, OpenCodeError } from './errors.js';
import type {
  Answer,
  Client,
  ForkInput,
  Live,
  Methods,
  Out,
  RunInput,
  SendInput,
  SessionID,
} from './types.js';

export interface OpenCodeService extends Methods {
  readonly harness: 'opencode';
  readonly clean: boolean;
  readonly run: (input: RunInput) => Stream.Stream<Out, OpenCodeError>;
  readonly fork: (input: ForkInput) => Stream.Stream<Out, OpenCodeError>;
  readonly send: (input: SendInput) => Stream.Stream<Out, OpenCodeError>;
  readonly respond: (
    session: SessionID,
    requestId: string,
    answer: Answer,
  ) => Effect.Effect<void, NotLive | OpenCodeError>;
  readonly cancel: (
    session: SessionID,
  ) => Effect.Effect<void, NotLive | OpenCodeError>;
  readonly watch: (session: SessionID) => Stream.Stream<Live>;
  readonly live: Effect.Effect<ReadonlyArray<Live>>;
  readonly client: Effect.Effect<Client, OpenCodeError>;
}

export class OpenCode extends Context.Service<OpenCode, OpenCodeService>()(
  '@kestack/ai-toolkit/OpenCode',
) {}
