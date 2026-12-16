import {
  type Cause,
  Context,
  Data,
  type Effect,
  type Queue,
  type Scope,
  type Stream,
} from 'effect';
import type { Stopped } from '@kestack/kabuki';
import type {
  Attention,
  ChatEvent,
  ModelChoice,
} from '@kestack/connect-plugin-contract/shared';
import type {
  ChatNotFound,
  ChatRefused,
} from '@kestack/connect-cloud-contract/agent';

export class NotLive extends Data.TaggedError('NotLive')<{
  readonly why: string;
}> {}

export class Live extends Context.Service<
  Live,
  {
    readonly chats: Effect.Effect<LiveChats, NotLive>;
    readonly cli: Effect.Effect<LiveCli, NotLive>;
    readonly changes: Stream.Stream<unknown>;
    readonly reach: (running: Running) => Effect.Effect<void>;
  }
>()('Cli/service/Live') {}

export interface Running {
  readonly chats: () => LiveChats | undefined;
  readonly cli: () => LiveCli | undefined;
  readonly changes: Stream.Stream<unknown>;
}

type Refused = ChatNotFound | ChatRefused | Stopped;

export interface LiveChats {
  readonly model: { readonly attention: Readonly<Record<string, Attention>> };
  readonly operations: {
    readonly start: (args: {
      readonly plugin: string;
      readonly target: string;
      readonly model: ModelChoice;
      readonly skill: string | null;
    }) => Effect.Effect<{ readonly chat: string }, ChatRefused | Stopped>;
    readonly wake: (args: {
      readonly plugin: string;
      readonly chat: string;
    }) => Effect.Effect<void, Stopped>;
  };
  child(slot: 'chats', key: string): LiveChat | undefined;
}

export interface LiveChat {
  readonly operations: {
    readonly prompt: (args: {
      readonly text: string;
      readonly model?: ModelChoice;
      readonly credential?: string;
    }) => Effect.Effect<
      { readonly from: number; readonly before: number },
      Refused
    >;
    readonly answer: (args: {
      readonly approval: string;
      readonly approve: boolean;
      readonly credential?: string;
    }) => Effect.Effect<void, Refused>;
    readonly cancel: () => Effect.Effect<void, Refused>;
    readonly follow: (args: {
      readonly from: number;
      readonly ends: number | null;
    }) => Effect.Effect<
      Queue.Dequeue<ChatEvent, Refused | Cause.Done>,
      never,
      Scope.Scope
    >;
  };
}

export interface LiveCli {
  readonly plugins: {
    readonly operations: {
      readonly update: () => Effect.Effect<Switched, Stopped>;
    };
  };
  readonly send: (message: { readonly _tag: 'UpdateAsked' }) => unknown;
}

export interface Switched {
  readonly switched: ReadonlyArray<string>;
  readonly held: ReadonlyArray<{
    readonly plugin: string;
    readonly why: string;
  }>;
}
