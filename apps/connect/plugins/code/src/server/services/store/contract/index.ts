import type { Image, Message } from '@kestack/ai-toolkit/projection';
import { Context, type Effect, type Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type {
  Harness,
  LiveBatch,
  MessagePage,
  Project,
  Session,
} from '../../../../plugin.ts';
import type { RawRecord, Writer } from '../../../db/index.ts';

export class Store extends Context.Service<Store, StoreService>()(
  'Code/server/Store',
) {}

export interface StoreService {
  readonly records: Records;
  readonly sessions: StoredSessions;
  readonly projects: StoredProjects;
  readonly settings: StoredSettings;
}

export interface Records {
  readonly append: (
    session: string,
    writer: Writer,
    record: unknown,
  ) => Effect.Effect<RawRecord>;
  readonly appendAll: (
    session: string,
    rows: ReadonlyArray<Appended>,
  ) => Effect.Effect<void>;
  readonly page: (
    chain: ReadonlyArray<Segment>,
    before: string | null,
    size?: number,
  ) => Effect.Effect<MessagePage>;
  readonly follow: (
    session: string,
    targetNow: Effect.Effect<Target>,
    after: string | null,
  ) => Stream.Stream<LiveBatch>;
  readonly whole: (
    chain: ReadonlyArray<Segment>,
    id: string,
  ) => Effect.Effect<Message | null>;
  readonly get: (
    session: string,
    id: string,
  ) => Effect.Effect<RawRecord | null>;
  readonly findLast: (
    session: string,
    keep: (record: RawRecord) => boolean,
  ) => Effect.Effect<RawRecord | null>;
  readonly removeAll: (session: string) => Effect.Effect<void>;
}

export interface StoredSessions {
  readonly changes: (
    after: Entity<Session> | null,
  ) => Stream.Stream<ReadonlyArray<Entity<Session>>>;
  readonly get: (id: string) => Effect.Effect<Entity<Session> | null>;
  readonly all: Effect.Effect<ReadonlyArray<Session>>;
  readonly active: Effect.Effect<ReadonlyArray<Session>>;
  readonly newestFirst: (
    before: Entity<Session> | null,
    keep: (session: Session) => boolean,
    limit: number,
  ) => Effect.Effect<ReadonlyArray<Entity<Session>>>;
  readonly insert: (session: Session) => Effect.Effect<Entity<Session>>;
  readonly update: (
    id: string,
    patch: Partial<Omit<Session, 'id'>>,
  ) => Effect.Effect<Entity<Session>>;
  readonly remove: (id: string) => Effect.Effect<void>;
}

export interface StoredProjects {
  readonly changes: (
    after: Entity<Project> | null,
  ) => Stream.Stream<ReadonlyArray<Entity<Project>>>;
  readonly get: (id: string) => Effect.Effect<Project | null>;
  readonly all: Effect.Effect<ReadonlyArray<Entity<Project>>>;
  readonly insert: (project: Project) => Effect.Effect<Entity<Project>>;
}

export interface StoredSettings {
  readonly enabled: Effect.Effect<ReadonlyArray<Harness>>;
  readonly setEnabled: (
    harness: Harness,
    enabled: boolean,
  ) => Effect.Effect<void>;
}

export interface Target {
  readonly session: string;
  readonly harness: Harness;
  readonly native: string | null;
}

export interface Segment {
  readonly target: Target;
  readonly upTo: string | null;
}

export interface Appended {
  readonly writer: Writer;
  readonly record: unknown;
  readonly at: number;
}

export interface AttachedFile {
  readonly name: string;
  readonly type: string;
  readonly path: string;
}

export type OwnRecord =
  | {
      readonly type: 'prompt';
      readonly text: string;
      readonly images: ReadonlyArray<Image>;
      readonly files?: ReadonlyArray<AttachedFile>;
      readonly resumed?: true;
    }
  | { readonly type: 'error'; readonly message: string }
  | { readonly type: 'notice'; readonly text: string }
  | {
      readonly type: 'aside';
      readonly question: string;
      readonly answer: string;
      readonly error?: string;
    }
  | { readonly type: 'interrupted' };
