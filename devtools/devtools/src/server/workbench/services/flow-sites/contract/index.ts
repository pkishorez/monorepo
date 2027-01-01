import { Context } from 'effect';
import type { Effect } from 'effect';
import type { NotedFlows } from '@kestack/devtools-kabuki/devtools';
import type {
  InstanceRefused,
  WorkbenchUnreadable,
} from '../../../rpc/workbench/contract/index.js';
import type { HeldWorktree } from '../../projects/contract/index.js';

export class FlowSites extends Context.Service<FlowSites, FlowSitesCalls>()(
  'Workbench/server/FlowSites',
) {}

export interface FlowSitesCalls {
  readonly build: (asked: {
    readonly at: HeldWorktree;
    readonly app: string;
  }) => Effect.Effect<FlowSite, InstanceRefused | WorkbenchUnreadable>;
  readonly list: Effect.Effect<ReadonlyArray<FlowSite>>;
  readonly noted: (site: FlowSite) => Effect.Effect<NotedFlows>;
  readonly flag: (
    site: FlowSite,
    flows: ReadonlyArray<string>,
  ) => Effect.Effect<void>;
  readonly keepTested: (
    site: FlowSite,
    tested: NotedFlows['tested'],
  ) => Effect.Effect<void>;
}

export interface FlowSite {
  readonly app: string;
  readonly worktree: string;
  readonly path: string;
  readonly builtAt: number;
  readonly folder: string;
  readonly files: string;
}
