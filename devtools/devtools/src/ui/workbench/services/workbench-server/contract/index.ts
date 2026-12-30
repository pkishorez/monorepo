import { Context, Data } from 'effect';
import type { Effect, Redacted } from 'effect';
import type {
  App,
  Browser,
  BrowserAct,
  FolderList,
  Instance,
  BrowserAsked,
  InstanceAt,
  Log,
  PlayAsked,
  Project,
  Scenario,
  ScenarioRun,
  StartAsked,
  StopAsked,
  WorktreeAt,
} from '../../../../../server/workbench/rpc/workbench/contract/index.js';

export class WorkbenchRefused extends Data.TaggedError('WorkbenchRefused')<{
  readonly message: string;
}> {}

export class WorkbenchServer extends Context.Service<
  WorkbenchServer,
  WorkbenchServerCalls
>()('Projects/service/WorkbenchServer') {}

type Answer<A> = Effect.Effect<A, WorkbenchRefused>;

export interface WorkbenchServerCalls {
  readonly projects: Answer<ReadonlyArray<Project>>;
  readonly addProject: (folder: string) => Answer<Project>;
  readonly removeProject: (id: string) => Answer<void>;
  readonly apps: (asked: {
    readonly project: string;
    readonly worktree: string;
  }) => Answer<ReadonlyArray<App>>;
  readonly folders: (path: string | null) => Answer<FolderList>;
  readonly instances: Answer<ReadonlyArray<Instance>>;
  readonly start: (asked: StartAsked) => Answer<ReadonlyArray<Instance>>;
  readonly stop: (asked: StopAsked) => Answer<ReadonlyArray<Instance>>;
  readonly deleteInstance: (asked: InstanceAt) => Answer<ReadonlyArray<string>>;
  readonly log: (asked: InstanceAt) => Answer<Log>;
  readonly browsers: Answer<ReadonlyArray<Browser>>;
  readonly openBrowser: (asked: BrowserAsked) => Answer<Browser>;
  readonly closeBrowser: (id: string) => Answer<string>;
  readonly actInBrowser: (asked: {
    readonly id: string;
    readonly acts: ReadonlyArray<BrowserAct>;
  }) => Answer<void>;
  readonly scenarios: (at: WorktreeAt) => Answer<ReadonlyArray<Scenario>>;
  readonly scenarioRuns: Answer<ReadonlyArray<ScenarioRun>>;
  readonly playScenarios: (
    asked: PlayAsked,
  ) => Answer<ReadonlyArray<ScenarioRun>>;
  readonly stopScenarios: Answer<ReadonlyArray<ScenarioRun>>;
  readonly keepSecrets: (asked: {
    readonly project: string;
    readonly values: Readonly<Record<string, Redacted.Redacted>>;
  }) => Answer<void>;
}
