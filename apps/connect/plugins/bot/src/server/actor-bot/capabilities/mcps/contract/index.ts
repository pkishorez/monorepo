import { Context, type Effect } from 'effect';
import type { McpPick } from '../../../../../contract/index.ts';
import type { AgentReach } from '../../../../services/agent/contract/index.ts';

export class Mcps extends Context.Service<Mcps, McpsService>()(
  'Bot/capability/Mcps',
) {}

export interface McpsService {
  readonly reach: (picks: ReadonlyArray<McpPick>) => Effect.Effect<AgentReach>;
}
