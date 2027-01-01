import type { OpenCode as Sdk } from '@opencode/sdk/effect';
import type { Data, Effect, Stream } from 'effect';
import type { OpenCodeError } from './errors.js';

export type Client = Sdk.Interface;

export type HostOptions = Sdk.CreateOptions;

type SessionApi = Client['session'];

type PromptInput = Parameters<SessionApi['prompt']>[0];

export type Event = Stream.Success<ReturnType<Client['event']['subscribe']>>;

export type SessionID = Extract<
  Event,
  { readonly type: 'session.created' }
>['data']['sessionID'];

export type SessionInfo = Effect.Success<ReturnType<SessionApi['create']>> & {
  readonly id: SessionID;
};

export type SessionOptions = NonNullable<Parameters<SessionApi['create']>[0]>;

export type Prompt = Omit<PromptInput, 'sessionID' | 'delivery'> & {
  readonly text: string;
};

export type UserMessage = Effect.Success<ReturnType<SessionApi['prompt']>> & {
  readonly id: string;
};

export type PermissionAsked = Extract<
  Event,
  { readonly type: 'permission.asked' }
>;

export type FormCreated = Extract<Event, { readonly type: 'form.created' }>;

export type Request = PermissionAsked | FormCreated;

export type PermissionAnswer = Omit<
  Parameters<Client['permission']['reply']>[0],
  'sessionID' | 'requestID'
>;

export type FormAnswer = Omit<
  Parameters<SessionApi['form']['reply']>[0],
  'sessionID' | 'formID'
>;

export type Answer = PermissionAnswer | FormAnswer;

export interface RunInput {
  readonly options?: SessionOptions;
  readonly prompt: Prompt;
}

export type Prepare = (
  session: SessionID,
) => Effect.Effect<void, OpenCodeError>;

export type ForkOptions = Parameters<SessionApi['fork']>[0] & {
  readonly sessionID: SessionID;
};

export type ForkInput = Omit<ForkOptions, 'sessionID'> & {
  readonly session: SessionID;
  readonly prompt: Prompt;
  readonly prepare?: Prepare;
};

export type Mode = 'queue' | 'steer';

export interface SendInput {
  readonly session: SessionID;
  readonly prompt: Prompt;
  readonly mode?: Mode;
  readonly prepare?: Prepare;
}

export type Status = 'completed' | 'cancelled' | 'failed';

export type Out = Data.TaggedEnum<{
  Started: { readonly session: SessionID; readonly joined?: true };
  Queued: { readonly position: number };
  Record: { readonly record: Event };
  Requested: { readonly request: Request };
  Steered: { readonly message: UserMessage };
  Ended: { readonly status: Status; readonly error?: string };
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
    readonly session: SessionID;
    readonly run: Stream.Stream<Out, OpenCodeError>;
  };
  Out: { readonly session: SessionID; readonly out: Out };
  Job: { readonly session: SessionID; readonly job: Job };
  Gone: { readonly session: SessionID; readonly error?: string };
}>;

export interface Live {
  readonly session: SessionID;
  readonly status: 'running' | 'ready';
  readonly queue: number;
  readonly requests: ReadonlyArray<Request>;
}

type Lift<F> = F extends (
  ...args: infer A
) => Effect.Effect<infer R, unknown, unknown>
  ? (...args: A) => Effect.Effect<R, OpenCodeError>
  : never;

export interface Methods {
  readonly sessions: Lift<SessionApi['list']>;
  readonly session: Lift<SessionApi['get']>;
  readonly messages: Lift<Client['message']['list']>;
  readonly message: Lift<SessionApi['message']['get']>;
  readonly context: Lift<SessionApi['context']>;
  readonly diff: Lift<SessionApi['diff']>;
  readonly compact: Lift<SessionApi['compact']>;
  readonly revert: Lift<SessionApi['revert']['stage']>;
  readonly unrevert: Lift<SessionApi['revert']['clear']>;
  readonly commitRevert: Lift<SessionApi['revert']['commit']>;
  readonly update: Lift<SessionApi['update']>;
  readonly remove: Lift<SessionApi['remove']>;
  readonly switchModel: Lift<SessionApi['switchModel']>;
  readonly switchAgent: Lift<SessionApi['switchAgent']>;
  readonly permissions: Lift<Client['permission']['list']>;
  readonly forms: Lift<SessionApi['form']['list']>;
  readonly providers: Lift<Client['provider']['list']>;
  readonly models: Lift<Client['model']['list']>;
  readonly defaultModel: Lift<Client['model']['default']>;
  readonly agents: Lift<Client['agent']['list']>;
  readonly commands: Lift<Client['command']['list']>;
  readonly skills: Lift<Client['skill']['list']>;
  readonly config: Lift<Client['config']['get']>;
  readonly mcp: Lift<Client['mcp']['list']>;
  readonly usageLimits: Lift<Client['usage']['limits']>;
  readonly integrations: Lift<Client['integration']['list']>;
  readonly info: Lift<Client['server']['info']>;
}

export interface McpInput {
  readonly directory: string;
  readonly name: string;
  readonly server: Readonly<
    | {
        type: 'local';
        command: ReadonlyArray<string>;
        environment?: Readonly<Record<string, string>>;
      }
    | {
        type: 'remote';
        url: string;
        headers?: Readonly<Record<string, string>>;
        /** How long one of its tools may take, in milliseconds. */
        timeout?: { readonly execution: number };
      }
  >;
}

export type Defaults = 'user' | 'none';
