import { Effect, Stream } from 'effect';
import {
  AgentsCalls,
  Refused,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { notReady } from './shared.ts';
import type { RunningServer } from './shared.ts';

const PATIENCE = '1 minute';

const answered = <A>(
  work: Effect.Effect<A, { readonly _tag: string; readonly why?: string }>,
) =>
  work.pipe(
    Effect.timeout(PATIENCE),
    Effect.mapError((error) =>
      'why' in error && error.why !== undefined
        ? new Refused({ why: error.why })
        : notReady(),
    ),
  );

export const agentsHandlers = (server: RunningServer) => {
  const { operations } = server.children.agents;
  return AgentsCalls.toLayer({
    'Agents.Watch': () =>
      Stream.unwrap(Effect.map(operations.agents(), Stream.fromQueue)).pipe(
        Stream.mapError(notReady),
      ),
    'Agents.Add': (agent) => answered(operations.add(agent)),
    'Agents.Change': (change) => answered(operations.change(change)),
    'Agents.Check': (agent) => answered(operations.check(agent)),
    'Agents.Remove': (agent) => answered(operations.remove(agent)),
    'Agents.Restore': (agent) => answered(operations.restore(agent)),
  });
};
