import { type Duration, Effect, Layer } from 'effect';
import { paceOf } from '../script.ts';
import { Claude } from './contract.ts';

const numbered = (prompt: string) => {
  const transcript = /<transcript>\n([\s\S]*?)\n<\/transcript>/.exec(
    prompt,
  )?.[1];
  return (transcript ?? '')
    .split('\n')
    .map((line) => /^\[(\d+)\] \S+ (.*)$/.exec(line))
    .filter((found) => found !== null)
    .map((found) => ({ n: Number(found[1]), text: found[2]! }));
};

const cutsOf = (prompt: string) => {
  const light = prompt.includes('strength "light"');
  const cuts = numbered(prompt).flatMap(({ n, text }) =>
    /sponsored/i.test(text)
      ? [{ from: n, to: n, kind: 'ad', reason: 'sponsor read for a VPN' }]
      : /subscribe/i.test(text)
        ? [
            {
              from: n,
              to: n,
              kind: 'ask',
              reason: 'asks to like and subscribe',
            },
          ]
        : /^hello/i.test(text) && !light
          ? [{ from: n, to: n, kind: 'filler-talk', reason: 'a greeting' }]
          : [],
  );
  return { cuts, learnings: [] };
};

const summaryOf = (prompt: string) => {
  const sentences = numbered(prompt);
  const last = Math.max(1, sentences.length);
  const middle = Math.max(1, Math.ceil(last / 2));
  return {
    overview:
      'The fake video Plugin wrote this summary without Claude. It says how rivers and glaciers shape valleys.',
    points: [
      {
        text: 'Rivers cut V-shaped valleys over thousands of years.',
        sentence: 1,
      },
      { text: 'Glaciers carve wide U-shaped valleys.', sentence: middle },
    ],
    chapters: [
      { title: 'Rivers', sentence: 1 },
      ...(middle > 1 ? [{ title: 'Glaciers', sentence: middle }] : []),
    ],
    learnings: [],
  };
};

export const fakeClaude = (beat: Duration.Input) =>
  Layer.succeed(
    Claude,
    Claude.of({
      ask: (prompt) =>
        Effect.as(
          Effect.sleep(paceOf(beat, prompt)),
          JSON.stringify(
            prompt.includes('<cut-rules>') ? cutsOf(prompt) : summaryOf(prompt),
          ),
        ),
    }),
  );
