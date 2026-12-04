import { Schema } from 'effect';
import { MessageSchema, ReplySchema } from '@kestack/ai-toolkit/projection';
import { Actor } from '@kestack/kabuki';
import { StdTableService } from '@kestack/std-toolkit/db';
import {
  Attachment,
  Branches,
  FolderExists,
  FolderListing,
  FolderNotFound,
  FolderUnreadable,
  Found,
  GitFailed,
  Harness,
  HarnessCard,
  HarnessFailed,
  HarnessNotEnabled,
  HarnessNotReady,
  InvalidFolderName,
  LiveBatch,
  MessagePage,
  Model,
  NotForkable,
  OutsideHome,
  Project,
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
} from '../../../../contract/index.ts';
import { codeTable } from '../../../db/index.ts';
import { Disk } from '../../../services/disk/contract/index.ts';
import { Git } from '../../../services/git/contract/index.ts';
import { Harnesses } from '../../../services/harnesses/contract/index.ts';

export const Picture = Schema.Struct({
  mediaType: Schema.String,
  data: Schema.String,
  path: Schema.String,
});

export const AttachedFile = Schema.Struct({
  name: Schema.String,
  type: Schema.String,
  path: Schema.String,
});

export const Prompt = Schema.Struct({
  text: Schema.String,
  images: Schema.Array(Picture),
  files: Schema.Array(AttachedFile),
  resumed: Schema.Boolean,
});

export type Prompt = typeof Prompt.Type;

export const Status = Schema.Literals(['completed', 'cancelled', 'failed']);

export type Status = typeof Status.Type;

export const Turn = Schema.Struct({
  harness: Harness,
  ask: Schema.NullOr(Schema.String),
  prompt: Prompt,
  record: Schema.NullOr(Schema.String),
  native: Schema.NullOr(Schema.String),
  steers: Schema.Array(Prompt),
  taken: Schema.Finite,
  waiting: Schema.Array(Prompt),
  cancelling: Schema.Boolean,
  status: Status,
  read: Schema.Boolean,
  steersRead: Schema.Finite,
  finishing: Schema.Boolean,
  asked: Schema.Array(Schema.String),
});

export type Turn = typeof Turn.Type;

export const Answer = Schema.TaggedUnion({
  Pending: {},
  Joined: {},
  Begun: {
    record: Schema.String,
    native: Schema.NullOr(Schema.String),
    failed: Schema.NullOr(Schema.String),
    finished: Schema.Boolean,
  },
});

export type Answer = typeof Answer.Type;

export const Checked = Schema.Struct({
  found: Found,
  models: Schema.Array(Model),
  round: Schema.Finite,
});

export type Checked = typeof Checked.Type;

const Resume = Schema.Struct({ session: Schema.String, harness: Harness });

const Id = Schema.NonEmptyString;

const NewId = Schema.String.check(Schema.isPattern(/^[A-Za-z0-9_-]+$/));

const OnHarness = { harness: Harness };

const OnSession = { session: Id };

const FolderErrors = [FolderNotFound, OutsideHome, FolderUnreadable] as const;

export const CodeShape = Actor.define('Code', {
  description:
    'The code Plugin Server on one Computer: keeps every Project and Session in the table, asks each harness whether it is ready, and runs each Session a prompt was sent to on its harness.',
  requires: [StdTableService(codeTable.logicalName), Disk, Git, Harnesses],
  state: { Opening: {}, Open: {}, Failed: { why: Schema.String } },
  model: {
    enabled: Schema.Array(Harness),
    found: Schema.Record(Harness, Checked),
    round: Schema.Finite,
    turns: Schema.Record(Schema.String, Turn),
    answers: Schema.Record(Schema.String, Answer),
    claims: Schema.Record(Schema.String, Schema.Array(Schema.String)),
    sessionsAt: Schema.Finite,
    projectsAt: Schema.Finite,
    written: Schema.Record(Schema.String, Schema.Finite),
  },
  message: {
    Opened: { enabled: Schema.Array(Harness), resumes: Schema.Array(Resume) },
    OpenFailed: { why: Schema.String },
    Found: { harness: Harness, ...Checked.fields },
    CheckAsked: {},
    EnabledSet: { harness: Harness, enabled: Schema.Boolean },
    Prompted: {
      ask: Schema.NullOr(Schema.String),
      session: Schema.String,
      harness: Harness,
      prompt: Prompt,
    },
    PromptKept: { session: Schema.String, record: Schema.String },
    Started: { session: Schema.String, native: Schema.String },
    Refused: { session: Schema.String, why: Schema.String },
    Ended: { session: Schema.String, status: Status },
    SteerTaken: { session: Schema.String },
    TurnRead: { session: Schema.String },
    SteerRead: { session: Schema.String },
    Asked: { session: Schema.String, ids: Schema.Array(Schema.String) },
    Finished: { session: Schema.String },
    StopAsked: { session: Schema.String },
    Collected: { ask: Schema.String },
    Claimed: { key: Schema.String, ask: Schema.String },
    Released: { key: Schema.String, ask: Schema.String },
    Wrote: { session: Schema.String },
    SessionsChanged: {},
    ProjectsChanged: {},
  },
  operations: {
    harnesses: { stream: Schema.Array(HarnessCard) },
    checkHarnesses: { result: Schema.Void },
    enableHarness: {
      args: OnHarness,
      result: HarnessCard,
      error: HarnessNotReady,
    },
    disableHarness: { args: OnHarness, result: HarnessCard },
    testHarness: {
      args: OnHarness,
      result: Schema.String,
      error: Schema.Union([HarnessNotEnabled, HarnessFailed]),
    },
    skills: {
      args: { project: Schema.String, harness: Harness },
      result: Schema.Array(Skill),
      error: Schema.Union([ProjectNotFound, HarnessNotEnabled, HarnessFailed]),
    },
    projects: {
      args: { after: Schema.NullOr(Project.entity) },
      stream: Schema.Array(Project.entity),
    },
    listFolder: {
      args: { path: Schema.String, query: Schema.optionalKey(Schema.String) },
      result: FolderListing,
      error: Schema.Union(FolderErrors),
    },
    createFolder: {
      args: { parent: Schema.String, name: Schema.String },
      result: FolderListing,
      error: Schema.Union([...FolderErrors, FolderExists, InvalidFolderName]),
    },
    openProject: {
      args: { path: Schema.String },
      result: Project.entity,
      error: Schema.Union(FolderErrors),
    },
    branches: {
      args: { project: Schema.String },
      result: Branches,
      error: Schema.Union([ProjectNotFound, FolderNotFound]),
    },
    sessions: {
      args: { after: Schema.NullOr(Session.entity) },
      stream: Schema.Array(Session.entity),
    },
    settledSessions: {
      args: { before: Schema.NullOr(Session.entity) },
      result: Schema.Array(Session.entity),
    },
    session: {
      args: OnSession,
      result: Session.entity,
      error: SessionNotFound,
    },
    messages: {
      args: { session: Id, before: Schema.NullOr(Schema.String) },
      result: MessagePage,
      error: SessionNotFound,
    },
    liveMessages: {
      args: { session: Id, after: Schema.NullOr(Schema.String) },
      stream: LiveBatch,
      error: SessionNotFound,
    },
    wholeMessage: {
      args: { session: Id, id: Id },
      result: Schema.NullOr(MessageSchema),
      error: SessionNotFound,
    },
    settle: { args: OnSession, result: Session.entity, error: SessionNotFound },
    unsettle: {
      args: OnSession,
      result: Session.entity,
      error: SessionNotFound,
    },
    startSession: {
      args: {
        id: NewId,
        project: Id,
        where: Where,
        confirmed: Schema.optionalKey(Schema.Boolean),
        harness: Harness,
        settings: Settings,
        text: Schema.String,
        attachments: Schema.Array(Attachment),
      },
      stream: StartStep,
      error: Schema.Union([
        ProjectNotFound,
        FolderNotFound,
        HarnessNotEnabled,
        WhereBlocked,
        SwitchNotConfirmed,
        GitFailed,
        HarnessFailed,
      ]),
    },
    send: {
      args: {
        session: Id,
        text: Schema.String,
        attachments: Schema.Array(Attachment),
        settings: Schema.optionalKey(Settings),
      },
      result: Schema.NullOr(Schema.String),
      error: Schema.Union([SessionNotFound, HarnessNotEnabled]),
    },
    stop: { args: OnSession, result: Schema.Void, error: SessionNotFound },
    questions: {
      args: OnSession,
      stream: Schema.Array(Schema.String),
      error: SessionNotFound,
    },
    answer: {
      args: { session: Id, request: Id, reply: ReplySchema },
      result: Schema.Void,
      error: Schema.Union([SessionNotFound, QuestionNotAsked, HarnessFailed]),
    },
    aside: {
      args: { session: Id, text: Schema.String },
      result: Schema.Void,
      error: Schema.Union([SessionNotFound, NotForkable, HarnessFailed]),
    },
    fork: {
      args: { session: Id, id: NewId, at: Id },
      result: Session.entity,
      error: Schema.Union([SessionNotFound, NotForkable]),
    },
  },
});
