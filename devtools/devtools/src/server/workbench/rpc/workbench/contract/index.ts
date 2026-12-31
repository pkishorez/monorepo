import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { BrowserKind } from '@kestack/workbench';

export const WORKBENCH_RPC_PATH = '/rpc/workbench';

export const Worktree = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  path: Schema.String,
  hasWorkbench: Schema.Boolean,
});

export const Project = Schema.Struct({
  id: Schema.String,
  path: Schema.String,
  worktrees: Schema.Array(Worktree),
  problem: Schema.NullOr(Schema.String),
});

export const Way = Schema.Struct({
  name: Schema.String,
  address: Schema.NullOr(Schema.String),
  isWebApp: Schema.Boolean,
  hasBuild: Schema.Boolean,
  missingSecrets: Schema.Array(Schema.String),
});

export const App = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  group: Schema.NullOr(Schema.String),
  ways: Schema.Array(Way),
  instances: Schema.Literals(['one-per-worktree', 'many-per-worktree']),
  uses: Schema.Array(Schema.String),
  data: Schema.NullOr(Schema.String),
  about: Schema.NullOr(Schema.String),
  onlyForTests: Schema.Boolean.annotate({
    description:
      'Only the Scenarios of its group use it, so starting the group leaves it out',
  }),
});

export const Instance = Schema.Struct({
  id: Schema.String,
  project: Schema.String,
  worktree: Schema.String,
  name: Schema.String,
  app: Schema.String,
  way: Schema.String,
  status: Schema.Literals([
    'Stopped',
    'Starting',
    'Running',
    'Stopping',
    'Failed',
  ]),
  problem: Schema.NullOr(Schema.String),
  address: Schema.NullOr(Schema.String),
  placeName: Schema.NullOr(
    Schema.String.annotate({
      description:
        'What the name of every Kabuki Session in this Instance ends with, such as launcher-1.connect.main.shop; null until DevTools has started it',
    }),
  ),
  uses: Schema.Array(Schema.Struct({ app: Schema.String, url: Schema.String })),
  startedAt: Schema.Number,
  isForTests: Schema.Boolean.annotate({
    description:
      'Scenarios started it, and it stops by itself once none uses it. False for one a person started',
  }),
  usedBy: Schema.Array(Schema.String).annotate({
    description:
      'The plays that use it now, whoever started it. Until this is empty nobody can stop, restart or delete it',
  }),
});

export { BrowserKind };

export const BROWSER_SIZE = {
  Chrome: { width: 1280, height: 800 },
  Safari: { width: 393, height: 659 },
} satisfies Readonly<Record<BrowserKind, unknown>>;

export const urlInDevTools = (asked: {
  readonly address: string;
  readonly session: string;
  readonly token: string | null;
}) => {
  const url = new URL(asked.address);
  url.searchParams.set('kabuki-session', asked.session);
  url.searchParams.set('devtools', asked.token ?? 'workbench');
  return url.href;
};

export const withoutToken = (text: string) =>
  text.replaceAll(/[?&]devtools=[^&#\s]*/g, '');

export const Browser = Schema.Struct({
  id: Schema.String,
  project: Schema.String,
  worktree: Schema.String,
  instance: Schema.String,
  number: Schema.Number,
  kind: BrowserKind,
  scenario: Schema.NullOr(
    Schema.String.annotate({
      description: 'The run of the Scenario that opened it, and closes it',
    }),
  ),
  status: Schema.Literals([
    'Downloading',
    'Opening',
    'Open',
    'Closing',
    'Failed',
  ]),
  problem: Schema.NullOr(Schema.String),
  url: Schema.String,
  picture: Schema.String,
  inspector: Schema.NullOr(Schema.String),
});

const At = { x: Schema.Number, y: Schema.Number };

const Click = {
  ...At,
  button: Schema.Literals(['left', 'middle', 'right']),
  clicks: Schema.Number,
};

export const BrowserAct = Schema.Union([
  Schema.TaggedStruct('Moved', At),
  Schema.TaggedStruct('Pressed', Click),
  Schema.TaggedStruct('Released', Click),
  Schema.TaggedStruct('Scrolled', At),
  Schema.TaggedStruct('KeyPressed', { key: Schema.String }),
  Schema.TaggedStruct('KeyReleased', { key: Schema.String }),
  Schema.TaggedStruct('TextPasted', { text: Schema.String }),
  Schema.TaggedStruct('Left', {}),
  Schema.TaggedStruct('WentBack', {}),
  Schema.TaggedStruct('Reloaded', {}),
]);

export const Asked = Schema.Union([
  Schema.TaggedStruct('App', { app: Schema.String, way: Schema.String }),
  Schema.TaggedStruct('Instance', { name: Schema.String }),
  Schema.TaggedStruct('Group', { group: Schema.String }),
  Schema.TaggedStruct('All', {}),
]);

export const StartAsked = Schema.Struct({
  project: Schema.String,
  worktree: Schema.String,
  what: Asked,
  takeOver: Schema.Boolean,
  rebuild: Schema.Boolean.annotate({
    description: 'Builds even when no code changed since the last build',
  }),
});

export const StopAsked = Schema.Struct({
  project: Schema.String,
  worktree: Schema.String,
  what: Asked,
});

export const InstanceAt = Schema.Struct({
  project: Schema.String,
  worktree: Schema.String,
  name: Schema.String,
});

export const BrowserAsked = Schema.Struct({
  ...InstanceAt.fields,
  kind: BrowserKind,
});

export const Folder = Schema.Struct({
  name: Schema.String,
  path: Schema.String,
  kind: Schema.Union([
    Schema.TaggedStruct('Plain', {}),
    Schema.TaggedStruct('Repository', {}),
    Schema.TaggedStruct('WorktreeFolder', {}),
    Schema.TaggedStruct('WithWorkbench', {
      worktrees: Schema.Array(Schema.String),
    }),
  ]),
});

export const FolderList = Schema.Struct({
  path: Schema.String,
  home: Schema.String,
  parent: Schema.NullOr(Schema.String),
  folders: Schema.Array(Folder),
});

export const ScenarioSection = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  about: Schema.String,
});

export const Scenario = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  about: Schema.String,
  group: Schema.String,
  section: ScenarioSection,
});

export const ScenarioPicture = Schema.Struct({
  file: Schema.String,
  browser: Schema.NullOr(Schema.String),
  kind: BrowserKind,
});

export const ScenarioStep = Schema.Struct({
  name: Schema.String,
  status: Schema.Literals(['Playing', 'Passed', 'Failed', 'Stopped']),
  problem: Schema.NullOr(Schema.String),
  startedAt: Schema.Number,
  endedAt: Schema.NullOr(Schema.Number),
  pictures: Schema.Array(ScenarioPicture),
});

export const ScenarioRun = Schema.Struct({
  id: Schema.String,
  project: Schema.String,
  worktree: Schema.String,
  scenario: Schema.String,
  name: Schema.String,
  status: Schema.Literals([
    'Waiting',
    'Playing',
    'Passed',
    'Failed',
    'Stopped',
  ]),
  problem: Schema.NullOr(Schema.String),
  askedAt: Schema.Number.annotate({
    description:
      'When it was asked to play. Scenarios asked for together have the same one',
  }),
  startedAt: Schema.NullOr(Schema.Number),
  endedAt: Schema.NullOr(Schema.Number),
  steps: Schema.Array(ScenarioStep),
});

export const WorktreeAt = Schema.Struct({
  project: Schema.String,
  worktree: Schema.String,
});

export const PlayAsked = Schema.Struct({
  ...WorktreeAt.fields,
  scenarios: Schema.Array(Schema.String).annotate({
    description:
      'By their ids, or a group or section for all of its, such as connect or connect/updates',
  }),
  rebuild: Schema.Boolean.annotate({
    description:
      'Builds and starts every app they use again, even when no code changed',
  }),
  clean: Schema.optionalKey(
    Schema.Boolean.annotate({
      description:
        'Plays them one after another, each with its Setups played for it alone, to prove that none needs another',
    }),
  ),
  keepOpen: Schema.optionalKey(
    Schema.Boolean.annotate({
      description:
        'Leaves every app, Instance and browser they opened, to look at. They are then yours to stop and delete',
    }),
  ),
});

export class NotAProject extends Schema.TaggedError<NotAProject>()(
  'NotAProject',
  { path: Schema.String, message: Schema.String },
) {}

export class WorkbenchUnreadable extends Schema.TaggedError<WorkbenchUnreadable>()(
  'WorkbenchUnreadable',
  { file: Schema.String, message: Schema.String },
) {}

export class FolderUnreadable extends Schema.TaggedError<FolderUnreadable>()(
  'FolderUnreadable',
  { path: Schema.String, message: Schema.String },
) {}

export const Log = Schema.Struct({ text: Schema.String, end: Schema.Number });

export class InstanceRefused extends Schema.TaggedError<InstanceRefused>()(
  'InstanceRefused',
  { message: Schema.String },
) {}

const InstanceProblem = Schema.Union([InstanceRefused, WorkbenchUnreadable]);

export const WorkbenchRpcs = RpcGroup.make(
  Rpc.make('projects', { success: Schema.Array(Project) }),
  Rpc.make('addProject', {
    payload: { folder: Schema.String },
    success: Project,
    error: NotAProject,
  }),
  Rpc.make('removeProject', {
    payload: { id: Schema.String },
    error: InstanceRefused,
  }),
  Rpc.make('apps', {
    payload: { project: Schema.String, worktree: Schema.String },
    success: Schema.Array(App),
    error: WorkbenchUnreadable,
  }),
  Rpc.make('folders', {
    payload: { path: Schema.NullOr(Schema.String) },
    success: FolderList,
    error: FolderUnreadable,
  }),
  Rpc.make('instances', { success: Schema.Array(Instance) }),
  Rpc.make('start', {
    payload: StartAsked,
    success: Schema.Array(Instance),
    error: InstanceProblem,
  }),
  Rpc.make('stop', {
    payload: StopAsked,
    success: Schema.Array(Instance),
    error: InstanceProblem,
  }),
  Rpc.make('deleteInstance', {
    payload: InstanceAt,
    success: Schema.Array(Schema.String),
    error: InstanceProblem,
  }),
  Rpc.make('log', {
    payload: InstanceAt,
    success: Log,
    error: InstanceRefused,
  }),
  Rpc.make('browsers', { success: Schema.Array(Browser) }),
  Rpc.make('openBrowser', {
    payload: BrowserAsked,
    success: Browser,
    error: InstanceRefused,
  }),
  Rpc.make('closeBrowser', {
    payload: { id: Schema.String },
    success: Schema.String,
    error: InstanceRefused,
  }),
  Rpc.make('actInBrowser', {
    payload: { id: Schema.String, acts: Schema.Array(BrowserAct) },
  }),
  Rpc.make('scenarios', {
    payload: WorktreeAt,
    success: Schema.Array(Scenario),
    error: InstanceProblem,
  }),
  Rpc.make('scenarioRuns', { success: Schema.Array(ScenarioRun) }),
  Rpc.make('playScenarios', {
    payload: PlayAsked,
    success: Schema.Array(ScenarioRun),
    error: InstanceProblem,
  }),
  Rpc.make('stopScenarios', { success: Schema.Array(ScenarioRun) }),
  Rpc.make('keepSecrets', {
    payload: {
      project: Schema.String,
      values: Schema.Record(
        Schema.String,
        Schema.RedactedFromValue(Schema.String),
      ),
    },
  }),
);

export {
  currentInstance,
  inUseText,
  isAskedFor,
  isInUse,
  isOfTests,
  isUp,
  neededBy,
  outOfDate,
} from './read.js';

export type Project = typeof Project.Type;
export type Worktree = typeof Worktree.Type;
export type App = typeof App.Type;
export type Instance = typeof Instance.Type;
export type Browser = typeof Browser.Type;
export type BrowserAct = typeof BrowserAct.Type;
export type Asked = typeof Asked.Type;
export type StartAsked = typeof StartAsked.Type;
export type StopAsked = typeof StopAsked.Type;
export type Log = typeof Log.Type;
export type InstanceAt = typeof InstanceAt.Type;
export type BrowserAsked = typeof BrowserAsked.Type;
export type Scenario = typeof Scenario.Type;
export type ScenarioSection = typeof ScenarioSection.Type;
export type ScenarioPicture = typeof ScenarioPicture.Type;
export type ScenarioStep = typeof ScenarioStep.Type;
export type ScenarioRun = typeof ScenarioRun.Type;
export type WorktreeAt = typeof WorktreeAt.Type;
export type PlayAsked = typeof PlayAsked.Type;
export type Folder = typeof Folder.Type;
export type FolderList = typeof FolderList.Type;
