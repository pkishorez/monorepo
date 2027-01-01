import { Effect, SubscriptionRef } from 'effect';
import type { Scope } from 'effect';
import { Failed, makeAgent } from '@kestack/ai-toolkit/agent';
import type { AgentService, StartInput } from '@kestack/ai-toolkit/agent';
import { makeAntigravity } from '@kestack/ai-toolkit/harness/antigravity/fake';
import { makeClaude } from '@kestack/ai-toolkit/harness/claude/fake';
import type { Reply } from '@kestack/ai-toolkit/harness/claude/fake';
import { makeCodex } from '@kestack/ai-toolkit/harness/codex/fake';
import type { AgentKind } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import { Fake } from '@kestack/kabuki/fake';
import type { AgentHome, LiveAgent } from '../contract/index.ts';
import { answerWith } from './answer.ts';
import type { State } from './state.ts';
import { whyNoModel, whyNotReady } from './why-not.ts';

const agentThat = (
  reply: Reply,
  kind: AgentKind,
): Effect.Effect<AgentService, never, Scope.Scope> => {
  switch (kind) {
    case 'Claude':
      return Effect.flatMap(makeClaude({ reply }), makeAgent);
    case 'Codex':
      return Effect.flatMap(makeCodex({ reply }), makeAgent);
    case 'Antigravity':
      return Effect.flatMap(makeAntigravity({ reply }), makeAgent);
  }
};

export const openAgent = (
  state: SubscriptionRef.SubscriptionRef<State>,
  { kind, home }: AgentHome,
): Effect.Effect<LiveAgent, never, Scope.Scope> =>
  Effect.gen(function* () {
    const agent = yield* agentThat(answerWith(state, home), kind);
    const mayStart = (input: Pick<StartInput, 'model'>) =>
      Effect.gen(function* () {
        const now = yield* Fake.until(state, ({ startsHeld }) => !startsHeld);
        const message = whyNotReady(now, home) ?? whyNoModel(now, home, input);
        if (message !== null) return yield* new Failed({ message });
      });
    const isHanded = ({ prompt }: Pick<StartInput, 'prompt'>) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        handed: [...now.handed, prompt],
      }));
    return {
      ...agent,
      start: (input) =>
        mayStart(input).pipe(
          Effect.andThen(agent.start(input)),
          Effect.tap(() => isHanded(input)),
        ),
      send: (input) =>
        mayStart(input).pipe(
          Effect.andThen(agent.send(input)),
          Effect.tap(() => isHanded(input)),
        ),
    };
  });
