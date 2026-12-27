import { Context } from 'effect';
import type { Effect } from 'effect';
import type {
  InstanceRefused,
  PlayAsked,
  Scenario,
  ScenarioRun,
  WorkbenchUnreadable,
  WorktreeAt,
} from '../../../rpc/workbench/contract/index.js';

export class Scenarios extends Context.Service<Scenarios, ScenariosCalls>()(
  'Workbench/server/Scenarios',
) {}

type Answer<A> = Effect.Effect<A, InstanceRefused | WorkbenchUnreadable>;

export interface ScenariosCalls {
  readonly list: (at: WorktreeAt) => Answer<ReadonlyArray<Scenario>>;
  readonly runs: Effect.Effect<ReadonlyArray<ScenarioRun>>;
  readonly play: (asked: PlayAsked) => Answer<ReadonlyArray<ScenarioRun>>;
  readonly stop: Effect.Effect<ReadonlyArray<ScenarioRun>>;
  readonly settle: (runs: ReadonlyArray<string>) => Effect.Effect<void>;
  readonly folder: (run: string) => Effect.Effect<string, InstanceRefused>;
  readonly picture: (asked: {
    readonly run: string;
    readonly file: string;
  }) => Effect.Effect<string, InstanceRefused>;
}
