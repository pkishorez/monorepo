import { Context, Data, type Effect, type Scope, type Stream } from 'effect';
import type { Entry } from '@kestack/ai-toolkit/agent';
import type {
  Attention,
  ChatEvent,
  ChatInfo,
  ChatStatus,
  HeldRisk,
  ModelChoice,
  Tokens,
} from '@kestack/connect-protocol/agent';

export class ChatsFailed extends Data.TaggedError('ChatsFailed')<{
  readonly message: string;
}> {}

export class Chats extends Context.Service<
  Chats,
  {
    readonly list: (
      plugin: string,
    ) => Effect.Effect<ReadonlyArray<ChatInfo>, ChatsFailed>;
    readonly chat: (
      plugin: string,
      chat: string,
    ) => Effect.Effect<KeptChat | null, ChatsFailed>;
    readonly create: (chat: KeptChat) => Effect.Effect<void, ChatsFailed>;
    readonly edit: (
      plugin: string,
      chat: string,
      edit: ChatEdit | ((held: KeptChat) => ChatEdit),
    ) => Effect.Effect<KeptChat, ChatsFailed>;
    readonly append: (
      plugin: string,
      chat: string,
      stored: Stored,
    ) => Effect.Effect<void, ChatsFailed>;
    readonly events: (
      plugin: string,
      chat: string,
      follow: Follow,
    ) => Stream.Stream<ChatEvent, ChatsFailed>;
    readonly approvals: (
      plugin: string,
      chat: string,
    ) => Effect.Effect<ReadonlyArray<KeptApproval>, ChatsFailed>;
    readonly putApproval: (
      plugin: string,
      approval: KeptApproval,
    ) => Effect.Effect<void, ChatsFailed>;
    readonly answer: (
      plugin: string,
      answer: Answer,
    ) => Effect.Effect<KeptApproval, ChatsFailed>;
    readonly learnings: (plugin: string) => Effect.Effect<string, ChatsFailed>;
    readonly saveLearning: (
      plugin: string,
      learning: NewLearning,
    ) => Effect.Effect<void, ChatsFailed>;
    readonly skill: (plugin: string) => Effect.Effect<string | null>;
    readonly work: (plugin: string) => Effect.Effect<string, ChatsFailed>;
    readonly ask: (plugin: string, chat: string) => Effect.Effect<void>;
    readonly keepCredential: (
      plugin: string,
      chat: string,
      credential: string,
    ) => Effect.Effect<void>;
    readonly credential: (
      plugin: string,
      chat: string,
    ) => Effect.Effect<string | null>;
    readonly asked: Stream.Stream<OfKept>;
    readonly running: (
      plugin: string,
      chat: string,
      cancel: Effect.Effect<void>,
    ) => Effect.Effect<void, never, Scope.Scope>;
    readonly cancel: (plugin: string, chat: string) => Effect.Effect<boolean>;
    readonly attention: Stream.Stream<ReadonlyArray<Attention>>;
    readonly recover: Effect.Effect<ReadonlyArray<OfKept>, ChatsFailed>;
  }
>()('Cli/service/Chats') {}

export interface OfKept {
  readonly plugin: string;
  readonly chat: string;
}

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

export interface Answer {
  readonly chat: string;
  readonly approval: string;
  readonly approve: boolean;
  readonly at: number;
}

export type Stored =
  | { readonly kind: 'agent'; readonly entry: Entry }
  | { readonly kind: 'chat'; readonly event: ChatEvent };

export interface Follow {
  readonly from: number;
  readonly untilTurnEnds: boolean;
}

export interface NewLearning {
  readonly title: string;
  readonly learned: string;
  readonly why: string;
  readonly chat: string;
  readonly at: number;
}
