import { homedir } from 'node:os';
import { join } from 'node:path';
import { Effect, Layer } from 'effect';
import type { Status } from '@kestack/ai-toolkit/agent';
import type { AgentStatus } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { loginPath } from '../../shared/index.ts';
import { CodingAgents } from '../contract/index.ts';
import type { AgentHome } from '../contract/index.ts';
import { agentHomeAt, makeHomeFor, realFolder } from './agent-home.ts';
import { openAgent } from './open-agent.ts';
import { signInAt } from './sign-in.ts';
import { usageAt } from './usage.ts';

const PATIENCE = '40 seconds';

const seenIn = (status: Status): AgentStatus => {
  if (!status.installed) return { _tag: 'NotInstalled' };
  if (status.signedIn === false) return { _tag: 'SignedOut' };
  return {
    _tag: 'Ready',
    account: status.account ?? null,
    plan: status.plan ?? null,
    models: status.models.map(
      ({ id, name, efforts, speeds, default: isRecommended }) => ({
        id,
        name,
        efforts,
        speeds,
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
      Antigravity: realFolder(join(homedir(), '.gemini')),
    };
    const placeFor = ({ kind }: AgentHome) =>
      Effect.map(knownPath, (path) => ({ path, usualHome: homes[kind] }));
    const open = (agentHome: AgentHome) =>
      Effect.flatMap(placeFor(agentHome), (place) =>
        openAgent(agentHome, place),
      );
    return {
      userHome: realFolder(homedir()),
      homes,
      locate: (folder) => Effect.sync(() => agentHomeAt(folder, homes)),
      status: (agentHome) =>
        open(agentHome).pipe(
          Effect.flatMap((agent) => agent.status),
          Effect.map(seenIn),
          Effect.scoped,
          Effect.timeoutOrElse({
            duration: PATIENCE,
            orElse: () => Effect.succeed(failed('It took too long to answer.')),
          }),
          Effect.catchTag('Failed', ({ message }) =>
            Effect.succeed(failed(message)),
          ),
        ),
      makeHome: (kind) => makeHomeFor(kind, homes),
      usage: (agentHome) =>
        placeFor(agentHome).pipe(
          Effect.flatMap((place) => usageAt(agentHome, place)),
          Effect.scoped,
          Effect.timeout(PATIENCE),
          Effect.catchCause((cause) =>
            Effect.as(
              Effect.logWarning(
                `${agentHome.kind} did not say its usage`,
                cause,
              ),
              null,
            ),
          ),
        ),
      signIn: (agentHome) =>
        Effect.flatMap(placeFor(agentHome), (place) =>
          signInAt(agentHome, place),
        ),
      open,
    };
  }),
);
