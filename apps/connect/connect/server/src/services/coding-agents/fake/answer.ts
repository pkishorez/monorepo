import { Effect, SubscriptionRef } from 'effect';
import { FetchHttpClient } from 'effect/http';
import type { Asked, Reply } from '@kestack/ai-toolkit/harness/claude/fake';
import { askTool, askTools } from '@kestack/connect-contracts/mcp';
import { Fake } from '@kestack/kabuki/fake';
import type { Part, State } from './state.ts';
import { whyNotReady } from './why-not.ts';

const CONNECT = 'connect';

const SKIPPED = 'skipped';

const PIECES_PER_SECOND = 20;

const RECALL = 'What do you remember?';

const recalled = ({ instructions }: Asked) =>
  (instructions?.split('memoryId:\n')[1] ?? 'Nothing.')
    .split('\n')
    .map((line) => line.replace(/^- | \([^(]*\)$/g, ''))
    .join(' ');

const USE = /^Use (\S+)(?: (\{.*\}))?$/;

const usualAnswer = (asked: Asked): ReadonlyArray<Part> => {
  const [, uses, args = '{}'] = USE.exec(asked.prompt) ?? [];
  if (uses !== undefined) return [{ uses, args: JSON.parse(args) }];
  return asked.prompt === RECALL
    ? [{ says: recalled(asked) }]
    : [{ says: 'You said: ' }, { says: asked.prompt }];
};

const used = ({ mcp }: Asked, name: string, args: object) =>
  Effect.gen(function* () {
    const server = mcp[CONNECT];
    if (server === undefined)
      return { text: 'I have no tools.', isError: true };
    const address = {
      url: server.url,
      key: server.headers['authorization']?.replace('Bearer ', '') ?? '',
    };
    const tool = (yield* askTools(address)).find((one) => one.name === name);
    if (tool === undefined)
      return { text: `I have no ${name}.`, isError: true };
    const { content, isError } = yield* askTool(address, tool, { ...args });
    return {
      text: content
        .flatMap((part) => (part.type === 'text' ? [part.text] : []))
        .join('\n'),
      isError: isError === true,
    };
  }).pipe(
    Effect.catch(({ message }) =>
      Effect.succeed({ text: message, isError: true }),
    ),
    Effect.provide(FetchHttpClient.layer),
  );

const inPieces = (words: string, seconds: number): ReadonlyArray<string> => {
  const each = words.match(/\s*\S+\s*/g) ?? [words];
  const size = Math.ceil(
    each.length / Math.max(1, Math.floor(seconds * PIECES_PER_SECOND)),
  );
  return Array.from({ length: Math.ceil(each.length / size) }, (_, at) =>
    each.slice(at * size, (at + 1) * size).join(''),
  );
};

export const answerWith =
  (state: SubscriptionRef.SubscriptionRef<State>, home: string): Reply =>
  (asked, speaker) =>
    Effect.gen(function* () {
      const { asksFirst, next } = yield* SubscriptionRef.modify(
        state,
        (now) => [
          { asksFirst: now.asksFirst, next: now.answers[0] },
          { ...now, asksFirst: false, answers: now.answers.slice(1) },
        ],
      );

      const mayGoOn = Effect.gen(function* () {
        const now = yield* Fake.until(
          state,
          (seen) => !seen.repliesHeld || whyNotReady(seen, home) !== null,
        );
        const why = whyNotReady(now, home);
        if (why !== null) return yield* Effect.fail(why);
      });

      let hasBegun = false;
      const spoken = (
        speak: (words: string) => Effect.Effect<void>,
        words: string,
        seconds: number,
      ) =>
        Effect.gen(function* () {
          const pieces = inPieces(words, seconds);
          for (const piece of pieces) {
            if (hasBegun) yield* mayGoOn;
            hasBegun = true;
            yield* speak(piece);
            if (seconds > 0)
              yield* Effect.sleep((seconds * 1000) / pieces.length);
          }
        });

      let lastAnswer: string | undefined;
      const act = (part: Part) =>
        Effect.gen(function* () {
          if ('says' in part)
            return yield* spoken(speaker.says, part.says, part.seconds ?? 0);
          if ('thinks' in part)
            return yield* spoken(
              speaker.thinks,
              part.thinks,
              part.seconds ?? 0,
            );
          if ('fails' in part) return yield* Effect.fail(part.fails);
          if ('plays' in part) return yield* speaker.plays(part.plays);
          if ('asks' in part) {
            lastAnswer =
              (yield* speaker.asks(part.asks, part.options)) ?? SKIPPED;
            return;
          }
          if ('runs' in part)
            yield* speaker.uses(
              { command: part.runs },
              Effect.succeed({
                text: part.prints ?? '',
                isError: part.isError === true,
              }).pipe(Effect.delay((part.seconds ?? 0) * 1000)),
            );
          else {
            const args = part.args ?? {};
            const { text } = yield* speaker.uses(
              { server: CONNECT, tool: part.uses, args },
              used(asked, part.uses, args),
            );
            if (next === undefined)
              yield* spoken(
                speaker.says,
                part.uses.includes('_show_') ? 'Here you go.' : text,
                0,
              );
          }
          yield* mayGoOn;
        });

      if (asksFirst) {
        const chosen = yield* speaker.asks('Which color?', ['Red', 'Blue']);
        yield* spoken(speaker.says, `You chose ${chosen ?? 'nothing'}. `, 0);
      }
      for (const part of next ?? usualAnswer(asked))
        if (part.when === undefined || part.when === lastAnswer)
          yield* act(part);
    });
