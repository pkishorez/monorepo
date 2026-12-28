import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { AgentRecord } from '../../../db/index.ts';

export class NotKept extends Data.TaggedError('NotKept')<{
  readonly message: string;
}> {}

export class AssistantData extends Context.Service<
  AssistantData,
  {
    readonly agents: Effect.Effect<ReadonlyArray<AgentRecord>, NotKept>;
    readonly keepAgent: (agent: AgentRecord) => Effect.Effect<void, NotKept>;
  }
>()('Server/service/AssistantData') {}

export type { AgentRecord };
