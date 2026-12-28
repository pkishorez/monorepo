import { Context } from 'effect';
import type { Effect } from 'effect';
import type { OfferedTool } from '@kestack/connect-contracts/mcp';

export class ComputerTools extends Context.Service<
  ComputerTools,
  {
    readonly list: (
      userId: string,
    ) => Effect.Effect<ReadonlyArray<OfferedTool>>;
  }
>()('Cloud/service/ComputerTools') {}

export type { OfferedTool };
