import type { Message, Reply } from '@kestack/ai-toolkit/projection';
import { Context, type Effect, type Stream } from 'effect';
import type { Entity } from '@kestack/std-toolkit/core';
import type {
  Attachment,
  FolderNotFound,
  GitFailed,
  Harness,
  HarnessFailed,
  HarnessNotEnabled,
  LiveBatch,
  MessagePage,
  NotForkable,
  ProjectNotFound,
  QuestionNotAsked,
  Session,
  SessionNotFound,
  Settings,
  Skill,
  StartStep,
  SwitchNotConfirmed,
  Where,
  WhereBlocked,
} from '../../../../plugin.ts';

export class Sessions extends Context.Service<Sessions, SessionsService>()(
  'Code/server/Sessions',
) {}

export interface SessionsService {
  readonly list: (
    after: Entity<Session> | null,
  ) => Stream.Stream<ReadonlyArray<Entity<Session>>>;
  readonly settled: (
    before: Entity<Session> | null,
  ) => Effect.Effect<ReadonlyArray<Entity<Session>>>;
  readonly one: (
    session: string,
  ) => Effect.Effect<Entity<Session>, SessionNotFound>;
  readonly messages: (
    session: string,
    before: string | null,
  ) => Effect.Effect<MessagePage, SessionNotFound>;
  readonly whole: (
    session: string,
    id: string,
  ) => Effect.Effect<Message | null, SessionNotFound>;
  readonly live: (
    session: string,
    after: string | null,
  ) => Stream.Stream<LiveBatch, SessionNotFound>;
  readonly settle: (
    session: string,
  ) => Effect.Effect<Entity<Session>, SessionNotFound>;
  readonly unsettle: (
    session: string,
  ) => Effect.Effect<Entity<Session>, SessionNotFound>;
  readonly start: (
    input: StartInput,
  ) => Stream.Stream<StartStep, StartFailed | HarnessNotEnabled>;
  readonly send: (
    input: SendInput,
  ) => Effect.Effect<string | null, SessionNotFound | HarnessNotEnabled>;
  readonly stop: (session: string) => Effect.Effect<void, SessionNotFound>;
  readonly questions: (
    session: string,
  ) => Stream.Stream<ReadonlyArray<string>, SessionNotFound>;
  readonly answer: (
    session: string,
    request: string,
    reply: Reply,
  ) => Effect.Effect<void, SessionNotFound | QuestionNotAsked | HarnessFailed>;
  readonly aside: (
    session: string,
    question: string,
  ) => Effect.Effect<void, SessionNotFound | NotForkable | HarnessFailed>;
  readonly fork: (
    session: string,
    fork: string,
    at: string,
  ) => Effect.Effect<Entity<Session>, SessionNotFound | NotForkable>;
  readonly skills: (
    project: string,
    harness: Harness,
  ) => Effect.Effect<
    ReadonlyArray<Skill>,
    ProjectNotFound | HarnessNotEnabled | HarnessFailed
  >;
}

export interface StartInput {
  readonly id: string;
  readonly project: string;
  readonly where: Where;
  readonly confirmed?: boolean;
  readonly harness: Harness;
  readonly settings: Settings;
  readonly text: string;
  readonly attachments: ReadonlyArray<Attachment>;
}

export interface SendInput {
  readonly session: string;
  readonly text: string;
  readonly attachments: ReadonlyArray<Attachment>;
  readonly settings?: Settings;
}

export type StartFailed =
  | ProjectNotFound
  | FolderNotFound
  | WhereBlocked
  | SwitchNotConfirmed
  | GitFailed
  | HarnessFailed;
