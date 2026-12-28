import type {
  CanUseTool,
  ElicitationRequest,
  ElicitationResult,
  Options,
  PermissionResult,
  PermissionMode,
  SDKMessage,
  SDKRateLimitInfo,
  SDKResultMessage,
  SDKUserMessage,
  SDKUserMessageReplay,
} from '@anthropic-ai/claude-agent-sdk';
import type { Data, Stream } from 'effect';
import type { ClaudeError } from './errors.js';

export type Prompt = SDKUserMessage['message']['content'];

export type ClaudeOptions = Omit<
  Options,
  | 'abortController'
  | 'canUseTool'
  | 'continue'
  | 'cwd'
  | 'forkSession'
  | 'onElicitation'
  | 'resume'
  | 'resumeSessionAt'
  | 'sessionId'
>;

export interface ToolRequest {
  readonly toolName: string;
  readonly input: Record<string, unknown>;
  readonly options: Omit<Parameters<CanUseTool>[2], 'signal'>;
}

export interface ElicitationAsk {
  readonly elicitation: ElicitationRequest;
  readonly options: { readonly requestId: string };
}

export type ClaudeRequest = ToolRequest | ElicitationAsk;

export type ClaudeAnswer = PermissionResult | ElicitationResult;

export type Status = 'completed' | 'cancelled' | 'failed';

export type Out = Data.TaggedEnum<{
  Started: { readonly session: string; readonly joined?: true };
  Queued: { readonly position: number };
  Record: { readonly record: SDKMessage };
  Requested: { readonly request: ClaudeRequest };
  Steered: { readonly message: SDKUserMessageReplay };
  Ended: {
    readonly status: Status;
    readonly at?: string;
    readonly result?: SDKResultMessage;
    readonly error?: string;
  };
}>;

export interface Job {
  readonly id: string;
  readonly kind: 'command' | 'agent' | 'other';
  readonly title: string;
  readonly call?: string;
  readonly status: 'running' | 'completed' | 'failed' | 'stopped';
}

export type Own = Data.TaggedEnum<{
  Run: {
    readonly session: string;
    readonly run: Stream.Stream<Out, ClaudeError>;
  };
  Out: { readonly session: string; readonly out: Out };
  Job: { readonly session: string; readonly job: Job };
  Gone: { readonly session: string; readonly error?: string };
}>;

export interface Live {
  readonly session: string;
  readonly cwd: string;
  readonly status: 'starting' | 'running' | 'ready';
  readonly queue: number;
  readonly requests: ReadonlyArray<ClaudeRequest>;
  readonly model?: string;
  readonly permissionMode?: PermissionMode;
  readonly rateLimit?: SDKRateLimitInfo;
}

export interface RunInput {
  readonly cwd: string;
  readonly prompt: Prompt;
  readonly options?: ClaudeOptions;
  readonly background?: boolean;
}

export type Mode = 'queue' | 'steer';

export interface SendInput extends RunInput {
  readonly session: string;
  readonly mode?: Mode;
}

export interface ForkInput extends RunInput {
  readonly session: string;
  readonly at?: string;
}

export interface StartInput {
  readonly cwd?: string;
  readonly options?: ClaudeOptions;
}
