import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type {
  McpPick,
  Message,
  Session,
  SessionBusy,
  SessionNotFound,
} from '../../../rpc/bot/contract/index.js';

export class Sessions extends Context.Service<
  Sessions,
  {
    readonly sessions: (
      after: Entity<Session> | null,
    ) => Stream.Stream<ReadonlyArray<Entity<Session>>>;
    readonly messages: (
      session: string,
      after: Entity<Message> | null,
    ) => Stream.Stream<ReadonlyArray<Entity<Message>>>;
    readonly create: (
      id: string,
      mcps: ReadonlyArray<McpPick>,
    ) => Effect.Effect<Entity<Session>>;
    readonly send: (
      session: string,
      id: string,
      text: string,
    ) => Effect.Effect<Entity<Message>, SessionNotFound | SessionBusy>;
    readonly setMcps: (
      session: string,
      mcps: ReadonlyArray<McpPick>,
    ) => Effect.Effect<Entity<Session>, SessionNotFound>;
    readonly cancel: (session: string) => Effect.Effect<void, SessionNotFound>;
  }
>()('Bot/server/Sessions') {}
