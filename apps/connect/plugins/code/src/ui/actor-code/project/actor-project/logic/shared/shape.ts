import { Schema } from 'effect';
import { eq } from '@tanstack/db';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { ConnectUiHost, PluginUi } from '@kestack/connect-plugin/ui';
import { Replica } from '@kestack/std-toolkit/replica';
import {
  Attachment,
  Branches,
  Harness,
  HarnessCard,
  Settings,
  Skill,
  START_STEPS,
  Where,
} from '@kestack/connect-plugin-code/api';
import {
  Choice,
  CodeDevice,
  CodeReplica,
} from '../../../../logic/shared/index.ts';

const OneProject = Schema.Struct({
  key: Schema.String,
  project: Schema.String,
});

export const ProjectRow = Replica.read('ProjectRow', {
  uses: [CodeReplica],
  args: OneProject,
  query:
    ({ key, project }) =>
    (q) =>
      q
        .from({ project: CodeReplica.at(key).projects })
        .where((row) => eq(row.project.id, project)),
});

export const InstanceSessions = Replica.read('InstanceSessions', {
  uses: [CodeReplica],
  args: Schema.Struct({ key: Schema.String }),
  query:
    ({ key }) =>
    (q) =>
      q.from({ session: CodeReplica.at(key).sessions }),
});

export const ChosenRows = Replica.read('ChosenRows', {
  uses: [CodeDevice],
  args: Schema.Struct({}),
  query: () => (q) => q.from({ chosen: CodeDevice.at().chosen }),
});

export const WHERE_KINDS = ['here', 'branch', 'new'] as const;

export const WhereKind = Schema.Literals(WHERE_KINDS);
export type WhereKind = typeof WhereKind.Type;

export const WhereDraft = Schema.Struct({
  kind: WhereKind,
  branch: Schema.NullOr(Schema.String),
  switching: Schema.Boolean,
  name: Schema.String,
  base: Schema.NullOr(Schema.String),
  worktree: Schema.Boolean,
});
export type WhereDraft = typeof WhereDraft.Type;

export const Unnamed = Schema.Struct({
  where: Where,
  confirmed: Schema.Boolean,
  harness: Harness,
  settings: Settings,
  text: Schema.String,
  attachments: Schema.Array(Attachment),
});
export type Unnamed = typeof Unnamed.Type;

export const Start = Schema.Struct({ id: Schema.String, ...Unnamed.fields });
export type Start = typeof Start.Type;

export const StartStep = Schema.Literals(START_STEPS);

export const StepLine = Schema.Struct({
  step: StartStep,
  state: Schema.Literals(['running', 'done']),
});
export type StepLine = typeof StepLine.Type;

export const Sending = Schema.Union([
  Schema.TaggedStruct('Naming', {}),
  Schema.TaggedStruct('Confirming', {
    start: Start,
    branch: Schema.String,
    sessions: Schema.Array(Schema.String),
  }),
  Schema.TaggedStruct('Starting', {
    start: Start,
    steps: Schema.Array(StepLine),
  }),
]);
export type Sending = typeof Sending.Type;

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const ProjectShape = Actor.define('Project', {
  description:
    'One Project on one code Instance: the new-Session screen. Where the Session runs (the main folder, an existing branch, or a new branch), the prompt with the chosen harness’s skills and attached files, and the harness, model, effort and permission it runs with; Send starts the Session and opens it. While its Computer has no harness enabled, its harness cards show first.',
  requires: [ConnectUiHost, CodeReplica, CodeDevice, Navigation],
  input: OneProject,
  model: {
    key: Schema.String,
    project: Schema.String,
    cards: Schema.NullOr(Schema.Array(HarnessCard)),
    unlisted: Schema.NullOr(Schema.String),
    branches: Schema.NullOr(Branches),
    reading: Schema.Boolean,
    unread: Schema.NullOr(Schema.String),
    where: WhereDraft,
    whereOpen: Schema.Boolean,
    skills: Schema.Record(Schema.String, Schema.Array(Skill)),
    attachments: Schema.Array(Attachment),
    refused: Schema.Array(Schema.String),
    sending: Schema.NullOr(Sending),
    problem: Schema.NullOr(Schema.String),
  },
  data: {
    project: ProjectRow.result,
    sessions: InstanceSessions.result,
    chosen: ChosenRows.result,
    instances: PluginUi.instances,
  },
  message: {
    WhereOpened: asked(
      {},
      'Open the Where picker, reading the Project’s branches again',
    ),
    WhereClosed: asked({}, 'Close the Where picker, keeping what was picked'),
    WhereKindPicked: asked(
      { kind: WhereKind },
      'Run in the main folder as it is, on an existing branch, or on a new branch',
    ),
    BranchPicked: asked(
      { branch: Schema.String },
      'Run on this existing branch: in its worktree when it has one',
    ),
    SwitchPicked: asked(
      { switching: Schema.Boolean },
      'For a branch with no worktree: switch the main folder to it (true) or open it in a new worktree (false)',
    ),
    NameTyped: asked(
      { name: Schema.String },
      'Name the new branch; empty names it from the Session’s title',
    ),
    BasePicked: asked(
      { base: Schema.String },
      'Make the new branch from this branch',
    ),
    WorktreePicked: asked(
      { worktree: Schema.Boolean },
      'Make the new branch in a new worktree (true) or switch the main folder to it (false)',
    ),
    ChoicePicked: asked(
      { choice: Choice },
      'Run with this harness, model, effort and permission; remembered for this Project and as the last choice',
    ),
    FilesAttached: asked(
      {
        attachments: Schema.Array(Attachment),
        refused: Schema.Array(Schema.String),
      },
      'Attach files read in the browser, their bytes in base64; refused names why a file was left out',
    ),
    AttachmentRemoved: asked(
      { index: Schema.Number },
      'Take an attached file off the prompt',
    ),
    SendAsked: asked(
      { text: Schema.String },
      'Start a new Session with this prompt, where and how picked',
    ),
    SwitchConfirmed: asked(
      {},
      'Switch the main folder even though idle Sessions there will see another branch',
    ),
    SwitchCancelled: asked({}, 'Leave the main folder on its branch'),
    ProblemDismissed: asked({}, 'Hide what went wrong with the last start'),
    RetryAsked: asked(
      {},
      'Try again to read the harness cards and the branches',
    ),
    CardsListed: { cards: Schema.Array(HarnessCard) },
    CardsUnlisted: { why: Schema.String },
    BranchesRead: { branches: Branches },
    BranchesUnread: { why: Schema.String },
    SkillsListed: { harness: Harness, skills: Schema.Array(Skill) },
    Named: { start: Start },
    StepReported: { id: Schema.String, line: StepLine },
    Started: { id: Schema.String, prompt: Schema.String },
    StartRefused: {
      id: Schema.String,
      branch: Schema.String,
      sessions: Schema.Array(Schema.String),
    },
    StartFailed: { id: Schema.String, why: Schema.String },
    ChoiceSaved: { failed: Schema.NullOr(Schema.String) },
  },
});
