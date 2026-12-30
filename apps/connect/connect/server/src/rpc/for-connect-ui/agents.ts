import { Effect, Stream } from 'effect';
import { AgentsCalls } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { answered, notReady } from './shared.ts';
import type { RunningServer } from './shared.ts';

export const agentsHandlers = (server: RunningServer) => {
  const { operations } = server.children.agents;
  return AgentsCalls.toLayer({
    'Agents.Watch': () =>
      Stream.unwrap(Effect.map(operations.agents(), Stream.fromQueue)).pipe(
        Stream.mapError(notReady),
      ),
    'Agents.Add': (agent) => answered(operations.add(agent)),
    'Agents.AddNew': (agent) => answered(operations.addNew(agent)),
    'Agents.Change': (change) => answered(operations.change(change)),
    'Agents.Check': (agent) => answered(operations.check(agent)),
    'Agents.SignIn': (agent) => answered(operations.signIn(agent)),
    'Agents.GiveCode': (code) => answered(operations.giveCode(code)),
    'Agents.StopSignIn': (agent) => answered(operations.stopSignIn(agent)),
    'Agents.Remove': (agent) => answered(operations.remove(agent)),
    'Agents.Restore': (agent) => answered(operations.restore(agent)),
  });
};
