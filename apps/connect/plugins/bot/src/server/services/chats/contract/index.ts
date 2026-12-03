import { Context, type Effect, type Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type {
  Chat,
  ChatBusy,
  ChatNotFound,
  McpPick,
  Message,
  WebTools,
} from '../../../../plugin.ts';

export class Chats extends Context.Service<Chats, ChatsService>()(
  'Bot/server/Chats',
) {}

export interface ChatsService {
  readonly chats: (
    after: Entity<Chat> | null,
  ) => Stream.Stream<ReadonlyArray<Entity<Chat>>>;
  readonly messages: (
    chat: string,
    after: Entity<Message> | null,
  ) => Stream.Stream<ReadonlyArray<Entity<Message>>>;
  readonly create: (
    id: string,
    picks: ReadonlyArray<McpPick>,
    web: WebTools,
  ) => Effect.Effect<Entity<Chat>>;
  readonly rename: (
    chat: string,
    title: string,
  ) => Effect.Effect<Entity<Chat>, ChatNotFound>;
  readonly remove: (chat: string) => Effect.Effect<void, ChatNotFound>;
  readonly send: (
    chat: string,
    id: string,
    text: string,
  ) => Effect.Effect<Entity<Message>, ChatNotFound | ChatBusy>;
  readonly setMcps: (
    chat: string,
    picks: ReadonlyArray<McpPick>,
  ) => Effect.Effect<Entity<Chat>, ChatNotFound>;
  readonly setWeb: (
    chat: string,
    web: WebTools,
  ) => Effect.Effect<Entity<Chat>, ChatNotFound>;
  readonly cancel: (chat: string) => Effect.Effect<void, ChatNotFound>;
}
