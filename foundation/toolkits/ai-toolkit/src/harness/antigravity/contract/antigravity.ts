import type {
  AvailableCommand,
  ClientContext,
  ContentBlock,
  CreateElicitationRequest,
  CreateElicitationResponse,
  ForkSessionRequest,
  InitializeResponse,
  JsonRpcId,
  ListSessionsRequest,
  ListSessionsResponse,
  NewSessionRequest,
  NewSessionResponse,
  PromptResponse,
  RequestPermissionRequest,
  RequestPermissionResponse,
  ResumeSessionRequest,
  SessionConfigOption,
  SessionModeState,
  SessionNotification,
  SetSessionConfigOptionRequest,
  SetSessionConfigOptionResponse,
} from '@agentclientprotocol/sdk/unstable';
import {
  Context,
  type Data,
  type Effect,
  type Scope,
  type Stream,
} from 'effect';
import type { AntigravityError, NotLive } from './errors.ts';
import type { PromptInput, Quota, Result } from './print.ts';

export interface Flags {
  readonly addDir?: ReadonlyArray<string>;
  readonly agent?: string;
  readonly geminiDir?: string;
  readonly appDataDir?: string;
  readonly sandbox?: boolean;
  readonly dangerouslySkipPermissions?: boolean;
  readonly args?: ReadonlyArray<string>;
}

export type ConfigValue = SetSessionConfigOptionRequest extends infer Request
  ? Request extends unknown
    ? Omit<Request, 'sessionId'>
    : never
  : never;

export interface RunOptions {
  readonly prompt: Array<ContentBlock>;
  readonly config?: ReadonlyArray<ConfigValue>;
  readonly flags?: Flags;
}

export interface RunInput extends RunOptions {
  readonly session: NewSessionRequest;
  readonly systemPrompt?: string;
}

export interface SendInput extends RunOptions {
  readonly session: ResumeSessionRequest;
  readonly mode?: 'queue' | 'steer';
}

export interface ForkInput extends RunOptions {
  readonly session: ForkSessionRequest;
}

export type Request =
  | {
      readonly method: 'session/request_permission';
      readonly id: JsonRpcId;
      readonly params: RequestPermissionRequest;
    }
  | {
      readonly method: 'elicitation/create';
      readonly id: JsonRpcId;
      readonly params: CreateElicitationRequest;
    };

export type Answer = RequestPermissionResponse | CreateElicitationResponse;

/** agy's token counts of one Run, which the protocol's own types left out from 2.16 on. */
export interface TokenCounts {
  readonly totalTokens: number;
  readonly inputTokens: number;
  readonly outputTokens: number;
  readonly thoughtTokens?: number | null;
  readonly cachedReadTokens?: number | null;
  readonly cachedWriteTokens?: number | null;
}

/** What agy answers a prompt with once its Run is over. */
export interface Answered extends PromptResponse {
  readonly usage?: TokenCounts | null;
}

export type Out = Data.TaggedEnum<{
  Started: {
    readonly session: string;
    readonly joined?: true;
    readonly version?: string;
  };
  Queued: { readonly position: number };
  Record: { readonly record: SessionNotification };
  Requested: { readonly request: Request };
  Steered: { readonly message: Array<ContentBlock> };
  Ended: {
    readonly status: 'completed' | 'cancelled' | 'failed';
    readonly result?: Answered;
    readonly error?: AntigravityError;
  };
}>;

export type Own = Data.TaggedEnum<{
  Out: { readonly session: string; readonly out: Out };
  Gone: { readonly session: string; readonly error?: string };
}>;

export interface Live {
  readonly session: string;
  readonly status: 'starting' | 'running' | 'ready';
  readonly queue: number;
  readonly requests: ReadonlyArray<Request>;
  readonly cwd: string;
  readonly initialize: InitializeResponse;
  readonly modes?: SessionModeState | null;
  readonly configOptions?: Array<SessionConfigOption> | null;
  readonly commands: Array<AvailableCommand>;
  readonly update?: SessionNotification;
}

export interface About {
  readonly initialize: InitializeResponse;
  readonly session?: NewSessionResponse;
}

export interface AntigravityService {
  readonly harness: 'antigravity';
  readonly run: (input: RunInput) => Stream.Stream<Out, AntigravityError>;
  readonly send: (input: SendInput) => Stream.Stream<Out, AntigravityError>;
  readonly fork: (input: ForkInput) => Stream.Stream<Out, AntigravityError>;
  readonly respond: (
    session: string,
    requestId: JsonRpcId,
    answer: Answer,
  ) => Effect.Effect<void, NotLive | AntigravityError>;
  readonly cancel: (session: string) => Effect.Effect<void, NotLive>;
  readonly listen: Effect.Effect<Stream.Stream<Own>, never, Scope.Scope>;
  readonly watch: (session: string) => Stream.Stream<Live>;
  readonly live: Effect.Effect<ReadonlyArray<Live>>;
  readonly initialize: (
    flags?: Flags,
  ) => Effect.Effect<InitializeResponse, AntigravityError>;
  readonly about: (flags?: Flags) => Effect.Effect<About, AntigravityError>;
  readonly listSessions: (
    request?: ListSessionsRequest,
    flags?: Flags,
  ) => Effect.Effect<ListSessionsResponse, AntigravityError>;
  readonly closeSession: (session: string) => Effect.Effect<void, NotLive>;
  readonly setConfigOption: (
    request: SetSessionConfigOptionRequest,
  ) => Effect.Effect<
    SetSessionConfigOptionResponse,
    NotLive | AntigravityError
  >;
  readonly prompt: (
    input: PromptInput,
  ) => Effect.Effect<Result, AntigravityError>;
  readonly usage: Effect.Effect<Quota, AntigravityError>;
  readonly connection: (
    session: string,
  ) => Effect.Effect<ClientContext, NotLive>;
}

export class Antigravity extends Context.Service<
  Antigravity,
  AntigravityService
>()('@kestack/ai-toolkit/Antigravity') {}
