import { Context, Schema } from 'effect';
import type { Effect, Redacted, Stream } from 'effect';
import type {
  Attention,
  ChatEvent,
  ChatInfo,
  KeyInfo,
  ModelChoice,
  Notes,
  Provider,
  ProviderState,
} from '@kestack/connect-plugin-contract/shared';
import type { ChatStart } from '@kestack/connect-cloud-contract/agent';

export class Agents extends Context.Service<
  Agents,
  {
    readonly providers: (
      at: ComputerAt,
    ) => Effect.Effect<ReadonlyArray<ProviderState>, Away>;
    readonly setAgent: (
      at: ComputerAt,
      provider: Provider,
      on: boolean,
    ) => Effect.Effect<void, Away>;
    readonly models: (
      at: ComputerAt,
    ) => Effect.Effect<ReadonlyArray<ModelChoice>, Away>;
    readonly setModels: (
      at: ComputerAt,
      models: ReadonlyArray<ModelChoice>,
    ) => Effect.Effect<void, Away>;
    readonly keys: (
      at: ComputerAt,
    ) => Effect.Effect<ReadonlyArray<KeyInfo>, Away>;
    readonly setKey: (
      at: ComputerAt,
      name: string,
      value: Redacted.Redacted<string>,
    ) => Effect.Effect<KeyInfo, Away>;
    readonly removeKey: (
      at: ComputerAt,
      name: string,
    ) => Effect.Effect<void, Away>;
    readonly chats: (
      at: ComputerAt,
      plugin: string,
    ) => Effect.Effect<ReadonlyArray<ChatInfo>, Away>;
    readonly start: (
      at: ComputerAt,
      start: Omit<ChatStart, 'credential'>,
    ) => Stream.Stream<ChatEvent, Away>;
    readonly send: (
      at: ComputerAt,
      send: ToTarget & {
        readonly text: string;
        readonly model?: ModelChoice;
      },
    ) => Stream.Stream<ChatEvent, Away>;
    readonly open: (
      at: ComputerAt,
      chat: ChatAt,
    ) => Stream.Stream<ChatEvent, Away>;
    readonly respond: (
      at: ComputerAt,
      respond: ToTarget & {
        readonly approval: string;
        readonly approve: boolean;
      },
    ) => Effect.Effect<void, Away>;
    readonly cancel: (
      at: ComputerAt,
      chat: ChatAt,
    ) => Effect.Effect<void, Away>;
    readonly notes: (
      at: ComputerAt,
      plugin: string,
    ) => Effect.Effect<Notes, Away>;
    readonly attention: (
      at: ComputerAt,
    ) => Stream.Stream<ReadonlyArray<Attention>, Away>;
  }
>()('Device/service/Agents') {}

export class Away extends Schema.TaggedError<Away>()('Away', {
  why: Schema.String,
  tooOld: Schema.Boolean,
}) {}

export interface ComputerAt {
  readonly account: string;
  readonly computer: string;
}

export interface ChatAt {
  readonly plugin: string;
  readonly chat: string;
}

export interface ToTarget extends ChatAt {
  readonly target: string;
}
