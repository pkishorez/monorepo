import { Context, Data, type Effect, type Stream } from 'effect';
import type {
  ChatEvent,
  ChatInfo,
  ChatStatus,
  HeldRisk,
  ModelChoice,
  Tokens,
} from '@kestack/connect-plugin-contract/shared';

export class ChatsFailed extends Data.TaggedError('ChatsFailed')<{
  readonly message: string;
}> {}

export class Chats extends Context.Service<
  Chats,
  {
    readonly list: (
      plugin: string,
    ) => Effect.Effect<ReadonlyArray<ChatInfo>, ChatsFailed>;
    readonly kept: Effect.Effect<ReadonlyArray<KeptChat>, ChatsFailed>;
    readonly chat: (
      plugin: string,
      chat: string,
    ) => Effect.Effect<KeptChat | null, ChatsFailed>;
    readonly approvals: (
      plugin: string,
      chat: string,
    ) => Effect.Effect<ReadonlyArray<KeptApproval>, ChatsFailed>;
    readonly events: (
      plugin: string,
      chat: string,
      follow: Follow,
    ) => Stream.Stream<ChatEvent, ChatsFailed>;
    readonly create: (chat: KeptChat) => Effect.Effect<void, ChatsFailed>;
    readonly write: (
      plugin: string,
      chat: string,
      writes: ReadonlyArray<Write>,
    ) => Effect.Effect<void, ChatsFailed>;
    readonly learnings: (plugin: string) => Effect.Effect<string, ChatsFailed>;
    readonly saveLearning: (
      plugin: string,
      learning: NewLearning,
    ) => Effect.Effect<void, ChatsFailed>;
    readonly skill: (plugin: string) => Effect.Effect<string | null>;
    readonly work: (
      plugin: string,
      chat: string,
    ) => Effect.Effect<string, ChatsFailed>;
  }
>()('Cli/service/Chats') {}

export interface KeptChat {
  readonly id: string;
  readonly plugin: string;
  readonly computer: string;
  readonly target: string;
  readonly model: ModelChoice;
  readonly session: string | null;
  readonly title: string | null;
  readonly status: ChatStatus;
  readonly startedAt: number;
  readonly updatedAt: number;
  readonly tokens: Tokens;
  readonly next: string | null;
  readonly unseen: boolean;
  readonly events: number;
  readonly skill: string | null;
}

export type ChatEdit = Partial<
  Omit<
    KeptChat,
    'id' | 'plugin' | 'computer' | 'target' | 'startedAt' | 'events' | 'skill'
  >
>;

export type ApprovalState = 'waiting' | 'approved' | 'declined';

export interface KeptApproval {
  readonly id: string;
  readonly chat: string;
  readonly call: string;
  readonly tool: string;
  readonly input: string;
  readonly risk: HeldRisk;
  readonly state: ApprovalState;
  readonly result: string | null;
  readonly failed: boolean;
  readonly calledAt: number | null;
  readonly told: boolean;
  readonly askedAt: number;
  readonly answeredAt: number | null;
}

export interface Logged {
  readonly kind: 'agent' | 'chat';
  readonly at: number;
  readonly data: string;
}

export type Write =
  | { readonly _tag: 'Event'; readonly event: Logged }
  | { readonly _tag: 'Approval'; readonly approval: KeptApproval }
  | { readonly _tag: 'Row'; readonly edit: ChatEdit };

export interface Follow {
  readonly from: number;
  readonly ends: number | null;
}

export interface NewLearning {
  readonly title: string;
  readonly learned: string;
  readonly why: string;
  readonly chat: string;
  readonly at: number;
}
