import { Context, type Effect, type Stream } from 'effect';
import type { Mcp, McpPick } from '../../../../plugin.ts';
import type { AgentReach } from '../../agent/contract/index.ts';

export class Mcps extends Context.Service<Mcps, McpsService>()(
  'Bot/server/Mcps',
) {}

export interface McpsService {
  readonly list: Stream.Stream<ReadonlyArray<Mcp>>;
  readonly reach: (picks: ReadonlyArray<McpPick>) => Effect.Effect<AgentReach>;
}
