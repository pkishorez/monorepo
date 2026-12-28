import { Effect } from 'effect';
import { connectServerTable } from '../../../db/index.ts';
import type { AgentRecord } from '../contract/index.ts';
import { EVERY_ROW } from './every-row.ts';

const { agents } = connectServerTable.entities;

const LIST = 'all';

export const readAgents = Effect.map(
  agents.query('primary', { pk: { list: LIST }, '>=': null }, EVERY_ROW),
  ({ items }) => items.map(({ value }) => value),
);

export const keepAgent = (agent: AgentRecord) =>
  Effect.gen(function* () {
    const key = { list: LIST, agentId: agent.agentId } as const;
    const known = yield* agents.get(key);
    yield* known === null
      ? agents.insert(agent)
      : agents.getAndUpdate(key, agent);
  });
