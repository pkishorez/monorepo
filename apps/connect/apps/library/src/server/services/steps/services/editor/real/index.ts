import { Effect, Layer, Schema } from 'effect';
import type { Context } from 'effect';
import { makeClaude } from '@kestack/ai-toolkit/harness/claude/real';
import { Programs } from '../../../../programs/contract/index.ts';
import { Editor, EditorFailed } from '../contract/index.ts';
import type { FoundCut, Told } from '../contract/index.ts';
import { askClaude } from './ask.ts';
import type { ClaudeGiven } from './ask.ts';
import {
  againPrompt,
  cutsPrompt,
  summaryPrompt,
  wholeSummaryPrompt,
} from './prompts.ts';

const SENTENCES_AT_ONCE = 1500;
const OVERLAP = 20;

const Cuts = Schema.Struct({
  cuts: Schema.Array(
    Schema.Struct({
      from: Schema.Int,
      to: Schema.Int,
      kind: Schema.Literals(['Ad', 'Ask', 'FillerTalk']),
      lightest: Schema.Literals(['Light', 'Normal', 'Heavy']),
      reason: Schema.String,
    }),
  ),
});

const Points = Schema.Array(
  Schema.Struct({ text: Schema.String, sentence: Schema.Int }),
);

const Whole = Schema.Struct({ overview: Schema.String, points: Points });

const Summary = Schema.Struct({
  ...Whole.fields,
  chapters: Schema.Array(
    Schema.Struct({ title: Schema.String, sentence: Schema.Int }),
  ),
});

export const overlappingParts = <A>(
  all: ReadonlyArray<A>,
  size = SENTENCES_AT_ONCE,
  overlap = OVERLAP,
): ReadonlyArray<ReadonlyArray<A>> => {
  const parts: Array<ReadonlyArray<A>> = [];
  for (let from = 0; ; from += size - overlap) {
    parts.push(all.slice(from, from + size));
    if (from + size >= all.length) return parts;
  }
};

const wrongNumber = (
  sentences: Told['sentences'],
  numbers: ReadonlyArray<number>,
) => {
  const first = sentences[0]?.n ?? 0;
  const last = sentences.at(-1)?.n ?? 0;
  const wrong = numbers.find((n) => n < first || n > last);
  return wrong === undefined
    ? null
    : `sentence ${wrong} is not one of ${first} to ${last}`;
};

const wrongCuts = (
  sentences: Told['sentences'],
  cuts: ReadonlyArray<FoundCut>,
) => {
  const backwards = cuts.find(({ from, to }) => from > to);
  return backwards === undefined
    ? wrongNumber(
        sentences,
        cuts.flatMap(({ from, to }) => [from, to]),
      )
    : `the cut from ${backwards.from} to ${backwards.to} goes backwards`;
};

const editing = (claude: ClaudeGiven): Context.Service.Shape<typeof Editor> => {
  const ask = <A>(
    prompt: string,
    answer: Schema.Codec<A, unknown>,
    wrong: (given: A) => string | null,
  ) =>
    Effect.gen(function* () {
      const first = yield* askClaude(claude, prompt, answer);
      const why = wrong(first);
      if (why === null) return first;
      const second = yield* askClaude(claude, againPrompt(prompt, why), answer);
      const still = wrong(second);
      return still === null
        ? second
        : yield* new EditorFailed({
            why: `Claude gave an answer that does not fit: ${still}`,
          });
    });
  const askEach = <A>(
    { sentences }: Told,
    progress: (fraction: number) => Effect.Effect<void>,
    one: (
      part: Told['sentences'],
      place: { readonly index: number; readonly count: number },
    ) => Effect.Effect<A, Effect.Error<ReturnType<typeof ask>>>,
  ) => {
    const parts = overlappingParts(sentences);
    return Effect.forEach(parts, (part, at) =>
      Effect.tap(one(part, { index: at + 1, count: parts.length }), () =>
        progress((at + 1) / (parts.length + 1)),
      ),
    );
  };
  return {
    findCuts: (told, progress) =>
      Effect.map(
        askEach(told, progress, (part, place) =>
          ask(cutsPrompt(told, part, place), Cuts, ({ cuts }) =>
            wrongCuts(part, cuts),
          ),
        ),
        (found) => found.flatMap(({ cuts }) => cuts),
      ),
    summarise: (told, progress) =>
      Effect.gen(function* () {
        const parts = yield* askEach(told, progress, (part, place) =>
          ask(summaryPrompt(told, part, place), Summary, (summary) =>
            wrongNumber(
              part,
              [...summary.points, ...summary.chapters].map(
                ({ sentence }) => sentence,
              ),
            ),
          ),
        );
        const [only] = parts;
        if (parts.length === 1 && only !== undefined) return only;
        const whole = yield* ask(
          wholeSummaryPrompt(told, parts),
          Whole,
          ({ points }) =>
            wrongNumber(
              told.sentences,
              points.map(({ sentence }) => sentence),
            ),
        );
        return {
          ...whole,
          chapters: parts.flatMap(({ chapters }, at) => {
            const first = at * (SENTENCES_AT_ONCE - OVERLAP) + 1;
            return at === 0
              ? chapters
              : chapters.filter(({ sentence }) => sentence >= first + OVERLAP);
          }),
        };
      }),
  };
};

export const editorLayer = (make = makeClaude({ linger: 0 })) =>
  Layer.effect(Editor)(
    Effect.map(Programs, ({ env }) => editing({ make, env })),
  );
