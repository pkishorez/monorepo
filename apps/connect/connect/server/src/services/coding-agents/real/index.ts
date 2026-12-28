import { homedir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import type { Status } from '@kestack/ai-toolkit/agent';
import type { AgentStatus } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { loginPath } from '../../shared/index.ts';
import { CodingAgents } from '../contract/index.ts';
import { agentHomeAt, realFolder } from './agent-home.ts';
import { openAgent } from './open-agent.ts';

const PATIENCE = '40 seconds';

const seenIn = (status: Status): AgentStatus => {
  if (!status.installed) return { _tag: 'NotInstalled' };
  if (status.signedIn === false) return { _tag: 'SignedOut' };
  return {
    _tag: 'Ready',
    account: status.account ?? null,
    plan: status.plan ?? null,
    models: status.models.map(
      ({ id, name, efforts, default: isRecommended }) => ({
        id,
        name,
        efforts,
        isRecommended,
      }),
    ),
  };
};

const failed = (why: string): AgentStatus => ({ _tag: 'Failed', why });

export const nodeCodingAgentsLayer = Layer.effect(CodingAgents)(
  Effect.gen(function* () {
    const knownPath = yield* Effect.cachedWithTTL(loginPath, '1 minute');
    const homes = {
      Claude: realFolder(join(homedir(), '.claude')),
      Codex: realFolder(join(homedir(), '.codex')),
    };
    return {
      userHome: realFolder(homedir()),
      homes,
      locate: (folder) => Effect.sync(() => agentHomeAt(folder, homes)),
      status: (agentHome) =>
        Effect.gen(function* () {
          const agent = yield* openAgent(agentHome, {
            path: yield* knownPath,
            usualHome: homes[agentHome.kind],
          });
          return seenIn(yield* agent.status);
        }).pipe(
          Effect.scoped,
          Effect.timeoutOrElse({
            duration: PATIENCE,
            orElse: () => Effect.succeed(failed('It took too long to answer.')),
          }),
          Effect.catchTag('Failed', ({ message }) =>
            Effect.succeed(failed(message)),
          ),
        ),
    };
  }),
);
