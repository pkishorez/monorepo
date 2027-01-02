import { Effect, SubscriptionRef } from 'effect';
import type { Scope } from 'effect';
import { Failed, makeAgent } from '@kestack/ai-toolkit/agent';
import type { AgentService, StartInput } from '@kestack/ai-toolkit/agent';
import { CLAUDE } from '@kestack/ai-toolkit/accounts';
import type { Account } from '@kestack/ai-toolkit/accounts';
import {
  makeClaude,
  recordings,
} from '@kestack/ai-toolkit/harness/claude/fake';
import type { Reply } from '@kestack/ai-toolkit/harness/claude/fake';
import { makeOpenCode } from '@kestack/ai-toolkit/harness/opencode/fake';
import { Fake } from '@kestack/kabuki/fake';
import { answerWith } from './answer.ts';
import { gardenAlbum } from './garden-album.ts';
import { siteBuild } from './site-build.ts';
import type { State } from './state.ts';
import { whyNoModel, whyNotReady } from './why-not.ts';

const agentThat = (
  reply: Reply,
  provider: string,
): Effect.Effect<AgentService, never, Scope.Scope> =>
  provider === CLAUDE
    ? Effect.flatMap(
        makeClaude({
          reply,
          recordings: [...recordings, ...gardenAlbum, ...siteBuild],
        }),
        makeAgent,
      )
    : Effect.flatMap(makeOpenCode({ reply, defaults: 'none' }), makeAgent);

export const openAgent = (
  state: SubscriptionRef.SubscriptionRef<State>,
  account: Account,
): Effect.Effect<AgentService, never, Scope.Scope> =>
  Effect.gen(function* () {
    const agent = yield* agentThat(
      answerWith(state, account),
      account.provider,
    );
    const mayStart = (input: Pick<StartInput, 'model'>) =>
      Effect.gen(function* () {
        const now = yield* Fake.until(state, ({ startsHeld }) => !startsHeld);
        const message =
          whyNotReady(now, account) ?? whyNoModel(now, account, input);
        if (message !== null) return yield* new Failed({ message });
      });
    const isHanded = ({
      prompt,
      images = [],
    }: Pick<StartInput, 'prompt' | 'images'>) =>
      SubscriptionRef.update(state, (now) => ({
        ...now,
        handed: [...now.handed, prompt],
        pictures: now.pictures + images.length,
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
