import { Context, type Effect, type Scope, type Stream } from 'effect';
import type { OpenCodeAccounts } from './accounts.js';
import type { NotLive, OpenCodeError } from './errors.js';
import type {
  Answer,
  Client,
  ForkInput,
  Live,
  McpInput,
  Methods,
  Out,
  Own,
  RunInput,
  SendInput,
  SessionID,
} from './types.js';

export interface OpenCodeService extends Methods {
  readonly harness: 'opencode';
  readonly clean: boolean;
  /** The names of the skills in a folder of them. */
  readonly skillNames: (root: string) => ReadonlyArray<string>;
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
  readonly stopJob: (
    session: SessionID,
    job: string,
  ) => Effect.Effect<void, NotLive | OpenCodeError>;
  readonly close: (session: SessionID) => Effect.Effect<void, NotLive>;
  readonly listen: Effect.Effect<Stream.Stream<Own>, never, Scope.Scope>;
  readonly watch: (session: SessionID) => Stream.Stream<Live>;
  readonly live: Effect.Effect<ReadonlyArray<Live>>;
  readonly addMcp: (
    input: McpInput,
  ) => Effect.Effect<void, OpenCodeError, Scope.Scope>;
  readonly accounts: OpenCodeAccounts;
  readonly client: Effect.Effect<Client, OpenCodeError>;
}

export class OpenCode extends Context.Service<OpenCode, OpenCodeService>()(
  '@kestack/ai-toolkit/OpenCode',
) {}
