import type {
  GetSessionInfoOptions,
  GetSessionMessagesOptions,
  GetSubagentMessagesOptions,
  ListSessionsOptions,
  ListSubagentsOptions,
  McpServerStatus,
  PermissionMode,
  Query,
  SDKControlGetContextUsageResponse,
  SDKSessionInfo,
  SessionMessage,
  SessionMutationOptions,
} from '@anthropic-ai/claude-agent-sdk';
import { Context, type Effect, type Scope, type Stream } from 'effect';
import type { About, Limits } from './about.js';
import type { ClaudeError, NotLive } from './errors.js';
import type {
  ClaudeAnswer,
  ForkInput,
  Live,
  Out,
  Own,
  RunInput,
  SendInput,
  StartInput,
} from './out.js';

export type FlagSettings = Parameters<Query['applyFlagSettings']>[0];

export interface ClaudeService {
  readonly harness: 'claude';
  /** The names of the skills in a folder of them. */
  readonly skillNames: (root: string) => ReadonlyArray<string>;
  readonly run: (input: RunInput) => Stream.Stream<Out, ClaudeError>;
  readonly fork: (input: ForkInput) => Stream.Stream<Out, ClaudeError>;
  readonly send: (input: SendInput) => Stream.Stream<Out, ClaudeError>;
  readonly respond: (
    session: string,
    requestId: string,
    answer: ClaudeAnswer,
  ) => Effect.Effect<void, NotLive | ClaudeError>;
  readonly cancel: (session: string) => Effect.Effect<void, NotLive>;
  readonly stopJob: (
    session: string,
    job: string,
  ) => Effect.Effect<void, NotLive | ClaudeError>;
  readonly close: (session: string) => Effect.Effect<void, NotLive>;
  readonly listen: Effect.Effect<Stream.Stream<Own>, never, Scope.Scope>;
  readonly watch: (session: string) => Stream.Stream<Live>;
  readonly live: Effect.Effect<ReadonlyArray<Live>>;

  readonly about: (input?: StartInput) => Effect.Effect<About, ClaudeError>;
  readonly limits: (input?: StartInput) => Effect.Effect<Limits, ClaudeError>;
  readonly contextUsage: (
    session: string,
  ) => Effect.Effect<SDKControlGetContextUsageResponse, NotLive | ClaudeError>;
  readonly mcpServerStatus: (
    session: string,
  ) => Effect.Effect<ReadonlyArray<McpServerStatus>, NotLive | ClaudeError>;
  readonly setModel: (
    session: string,
    model?: string,
  ) => Effect.Effect<void, NotLive | ClaudeError>;
  readonly setPermissionMode: (
    session: string,
    mode: PermissionMode,
  ) => Effect.Effect<void, NotLive | ClaudeError>;
  readonly applyFlagSettings: (
    session: string,
    settings: FlagSettings,
  ) => Effect.Effect<void, NotLive | ClaudeError>;

  readonly listSessions: (
    options?: ListSessionsOptions,
  ) => Effect.Effect<ReadonlyArray<SDKSessionInfo>, ClaudeError>;
  readonly sessionInfo: (
    session: string,
    options?: GetSessionInfoOptions,
  ) => Effect.Effect<SDKSessionInfo | undefined, ClaudeError>;
  readonly sessionMessages: (
    session: string,
    options?: GetSessionMessagesOptions,
  ) => Effect.Effect<ReadonlyArray<SessionMessage>, ClaudeError>;
  readonly listSubagents: (
    session: string,
    options?: ListSubagentsOptions,
  ) => Effect.Effect<ReadonlyArray<string>, ClaudeError>;
  readonly subagentMessages: (
    session: string,
    agentId: string,
    options?: GetSubagentMessagesOptions,
  ) => Effect.Effect<ReadonlyArray<SessionMessage>, ClaudeError>;
  readonly renameSession: (
    session: string,
    title: string,
    options?: SessionMutationOptions,
  ) => Effect.Effect<void, ClaudeError>;
  readonly tagSession: (
    session: string,
    tag: string | null,
    options?: SessionMutationOptions,
  ) => Effect.Effect<void, ClaudeError>;
  readonly deleteSession: (
    session: string,
    options?: SessionMutationOptions,
  ) => Effect.Effect<void, ClaudeError>;
}

export class Claude extends Context.Service<Claude, ClaudeService>()(
  '@kestack/ai-toolkit/Claude',
) {}
