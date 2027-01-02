import { Effect, SubscriptionRef } from 'effect';
import { FetchHttpClient } from 'effect/http';
import type { Asked, Reply } from '@kestack/ai-toolkit/harness/claude/fake';
import type { Account } from '@kestack/ai-toolkit/accounts';
import { askTool, askTools } from '@kestack/connect-contracts/mcp';
import { Fake } from '@kestack/kabuki/fake';
import type { Part, State } from './state.ts';
import { whyNotReady } from './why-not.ts';

const CONNECT = 'connect';

const SKIPPED = 'skipped';

const DONE = 'done';

const REFUSED = 'refused';

const PIECE_WORDS = 3;

const PIECE_TAKES = '50 millis';

const WORK_TAKES = '500 millis';

const COLOR = {
  question: 'Which color?',
  options: [{ label: 'Red' }, { label: 'Blue' }],
};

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

const inPieces = (words: string): ReadonlyArray<string> => {
  const each = words.match(/\s*\S+\s*/g) ?? [words];
  return Array.from({ length: Math.ceil(each.length / PIECE_WORDS) }, (_, at) =>
    each.slice(at * PIECE_WORDS, (at + 1) * PIECE_WORDS).join(''),
  );
};

export const answerWith =
  (state: SubscriptionRef.SubscriptionRef<State>, account: Account): Reply =>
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
          (seen) => !seen.repliesHeld || whyNotReady(seen, account) !== null,
        );
        const why = whyNotReady(now, account);
        if (why !== null) return yield* Effect.fail(why);
      });

      let hasBegun = false;
      const spoken = (
        speak: (words: string) => Effect.Effect<void>,
        pieces: ReadonlyArray<string>,
      ) =>
        Effect.gen(function* () {
          for (const [at, piece] of pieces.entries()) {
            if (at > 0) yield* Effect.sleep(PIECE_TAKES);
            if (hasBegun) yield* mayGoOn;
            hasBegun = true;
            yield* speak(piece);
          }
        });

      let lastAnswer: string | undefined;
      const act = (part: Part) =>
        Effect.gen(function* () {
          if ('says' in part)
            return yield* spoken(
              speaker.says,
              part.atOnce === true ? [part.says] : inPieces(part.says),
            );
          if ('thinks' in part) {
            yield* spoken(speaker.thinks, inPieces(part.thinks));
            return yield* Effect.sleep(WORK_TAKES);
          }
          if ('fails' in part) return yield* Effect.fail(part.fails);
          if ('plays' in part) return yield* speaker.plays(part.plays);
          if ('asks' in part) {
            const answers = yield* speaker.asks(part.asks);
            lastAnswer =
              answers === null ? SKIPPED : Object.values(answers).join(', ');
            return;
          }
          if ('runs' in part)
            yield* speaker.uses(
              { command: part.runs },
              Effect.succeed({
                text: part.prints ?? '',
                isError: part.isError === true,
              }).pipe(Effect.delay(WORK_TAKES)),
            );
          else {
            const args = part.args ?? {};
            const { text, isError } = yield* speaker.uses(
              { server: CONNECT, tool: part.uses, args },
              used(asked, part.uses, args),
            );
            lastAnswer = isError ? REFUSED : DONE;
            if (next === undefined)
              yield* spoken(speaker.says, [
                part.uses.includes('_show_') ? 'Here you go.' : text,
              ]);
          }
          yield* mayGoOn;
        });

      if (asksFirst) {
        const answers = yield* speaker.asks([COLOR]);
        const chosen = answers?.[COLOR.question] ?? 'nothing';
        yield* spoken(speaker.says, [`You chose ${chosen}. `]);
      }
      for (const part of next ?? usualAnswer(asked))
        if (part.when === undefined || part.when === lastAnswer)
          yield* act(part);
    });
