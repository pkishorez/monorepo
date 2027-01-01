import { Effect, Stream } from 'effect';
import { Accounts } from '@kestack/ai-toolkit/accounts';
import {
  AgentsCalls,
  MAIN_PROVIDERS,
  Refused,
} from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { answered, notReady } from './shared.ts';
import type { RunningServer } from './shared.ts';

const isMain = (provider: string) =>
  MAIN_PROVIDERS.some(({ id }) => id === provider);

export const agentsHandlers = (server: RunningServer) => {
  const { operations } = server.children.agents;
  return AgentsCalls.toLayer(
    Effect.map(Accounts, ({ providers }) => ({
      'Agents.Watch': () =>
        Stream.unwrap(Effect.map(operations.agents(), Stream.fromQueue)).pipe(
          Stream.mapError(notReady),
        ),
      'Agents.Providers': () =>
        providers.pipe(
          Effect.map((all) => ({
            providers: all.flatMap(({ id, name, takesKey }) =>
              takesKey && !isMain(id) ? [{ id, name, takesKey }] : [],
            ),
          })),
          Effect.mapError(({ why }) => new Refused({ why })),
        ),
      'Agents.Add': (agent) => answered(operations.add(agent)),
      'Agents.Rename': (agent) => answered(operations.rename(agent)),
      'Agents.Check': (agent) => answered(operations.check(agent)),
      'Agents.SignIn': (agent) => answered(operations.signIn(agent)),
      'Agents.GiveCode': (code) => answered(operations.giveCode(code)),
      'Agents.StopSignIn': (agent) => answered(operations.stopSignIn(agent)),
      'Agents.UseKey': (key) => answered(operations.useKey(key)),
      'Agents.Remove': (agent) => answered(operations.remove(agent)),
      'Agents.InstallClaudeCode': () =>
        answered(operations.installClaudeCode()),
      'Agents.UpdateClaudeCode': () => answered(operations.updateClaudeCode()),
    })),
  );
};
