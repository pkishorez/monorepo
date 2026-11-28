import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type { Mcp, McpPick } from '../../../rpc/bot/contract/index.js';
import type { AgentReach } from '../../agent/contract/index.js';

export class Mcps extends Context.Service<
  Mcps,
  {
    readonly computer: string;
    readonly list: Stream.Stream<ReadonlyArray<Mcp>>;
    readonly reach: (
      picks: ReadonlyArray<McpPick>,
    ) => Effect.Effect<AgentReach>;
  }
>()('Bot/server/Mcps') {}
