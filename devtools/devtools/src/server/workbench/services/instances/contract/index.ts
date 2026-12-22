import { Context } from 'effect';
import type { Effect } from 'effect';
import type {
  App,
  Browser,
  Instance,
  InstanceAt,
  InstanceRefused,
  Log,
  StartAsked,
  StopAsked,
  WorkbenchUnreadable,
} from '../../../rpc/workbench/contract/index.js';

export class Instances extends Context.Service<Instances, InstancesCalls>()(
  'Workbench/server/Instances',
) {}

type Changed<A> = Effect.Effect<A, InstanceRefused | WorkbenchUnreadable>;

export interface InstancesCalls {
  readonly apps: (
    asked: Pick<InstanceAt, 'project' | 'worktree'>,
  ) => Effect.Effect<ReadonlyArray<App>, WorkbenchUnreadable>;
  readonly list: Effect.Effect<ReadonlyArray<Instance>>;
  readonly start: (asked: StartAsked) => Changed<ReadonlyArray<Instance>>;
  readonly stop: (asked: StopAsked) => Changed<ReadonlyArray<Instance>>;
  readonly remove: (asked: InstanceAt) => Changed<ReadonlyArray<string>>;
  readonly browsers: Effect.Effect<ReadonlyArray<Browser>>;
  readonly openBrowser: (
    asked: InstanceAt,
  ) => Effect.Effect<Browser, InstanceRefused>;
  readonly settle: (asked: InstanceAt) => Effect.Effect<void>;
  readonly answers: (asked: InstanceAt) => Effect.Effect<boolean>;
  readonly log: (asked: InstanceAt) => Effect.Effect<Log, InstanceRefused>;
}
