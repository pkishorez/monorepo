import { Deferred, Effect, Layer } from 'effect';
import { Judge, JudgeAway } from '../contract/index.ts';

const numbered = (prompt: string) =>
  Array.from(prompt.matchAll(/^\[(\d+)\] \S+ (.*)$/gm), (found) => ({
    n: Number(found[1]),
    text: found[2]!,
  }));

const answer = (prompt: string) => {
  const lines = numbered(prompt);
  if (prompt.includes('<cut-rules>')) {
    const ads = lines.filter(({ text }) => /sponsor|code TALK/i.test(text));
    return JSON.stringify({
      cuts:
        ads.length === 0
          ? []
          : [
              {
                from: lines.at(-1)!.n,
                to: lines.at(-1)!.n,
                kind: 'filler-talk',
                strength: 'normal',
                reason: 'sign-off',
              },
              {
                from: ads[0]!.n,
                to: ads.at(-1)!.n,
                kind: 'ad',
                strength: 'light',
                reason: 'sponsor read for a VPN',
              },
            ],
    });
  }
  if (prompt.includes('<page>'))
    return JSON.stringify({
      overview: 'A short post on why links are worth keeping.',
      points: ['Keep the link.', 'Read it later.'],
    });
  return JSON.stringify({
    overview:
      'A short talk on trimming videos so pauses shrink and breaths stay.',
    points: [
      { text: 'Long pauses get shorter.', sentence: Math.min(2, lines.length) },
    ],
    chapters: [
      { title: 'Welcome', sentence: 1 },
      { title: 'Pauses', sentence: Math.min(2, lines.length) },
    ],
  });
};

export const fakeJudge = (state: JudgeKnobs): Layer.Layer<Judge> =>
  Layer.succeed(Judge, {
    ask: (prompt) =>
      Effect.gen(function* () {
        state.prompts.push(prompt);
        if (state.breaks) return yield* Effect.die(new Error('spawn E2BIG'));
        if (state.claude !== null)
          return yield* new JudgeAway({ why: state.claude });
        if (state.summing !== null && !prompt.includes('<cut-rules>'))
          yield* Deferred.await(state.summing);
        return answer(prompt);
      }),
  });

export interface JudgeKnobs {
  readonly prompts: Array<string>;
  readonly breaks: boolean;
  readonly claude: string | null;
  readonly summing: Deferred.Deferred<void> | null;
}
