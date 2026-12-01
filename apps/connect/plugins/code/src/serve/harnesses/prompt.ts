import { Antigravity } from '@kestack/ai-toolkit/harness/antigravity';
import { Claude } from '@kestack/ai-toolkit/harness/claude';
import { Codex } from '@kestack/ai-toolkit/harness/codex';
import {
  claude,
  codex,
  type Entry,
  type Message,
} from '@kestack/ai-toolkit/projection';
import { Effect, Stream } from 'effect';
import { Disk, type Edges } from '../../edges/index.ts';
import { type Harness, PERMISSIONS } from '../../plugin.ts';

export const TEST_PROMPT = 'Reply with one short line to say you are ready.';

const ANSWER_WITHIN = '2 minutes';

const NO_WORDS = 'It answered with no words.';

type Asked = Effect.Effect<string, string, Edges>;

const entriesOf = <R>(outs: ReadonlyArray<R>): ReadonlyArray<Entry<R>> =>
  outs.map((record, at) => ({ id: `test-${at}`, at, record }));

const replyOf = (
  messages: ReadonlyArray<Message>,
): Effect.Effect<string, string> => {
  const parts = messages
    .filter(({ agent }) => agent === null)
    .flatMap(({ parts }) => parts);
  const end = parts.findLast((part) => part.type === 'end');
  if (end?.type === 'end' && end.status !== 'completed')
    return Effect.fail(end.error ?? `It ended ${end.status}`);
  const text = parts
    .flatMap((part) => (part.type === 'text' ? [part.text] : []))
    .join('\n')
    .trim();
  return Effect.succeed(text === '' ? NO_WORDS : text);
};

const askClaude = (cwd: string): Asked =>
  Effect.gen(function* () {
    let session = '';
    const outs = yield* (yield* Claude)
      .create({
        cwd,
        prompt: TEST_PROMPT,
        options: { persistSession: false, permissionMode: 'plan' },
      })
      .pipe(
        Stream.tap((out) =>
          Effect.sync(() => {
            if (out._tag === 'Started') session = out.id;
          }),
        ),
        Stream.runCollect,
        Effect.mapError(({ message }) => message),
      );
    return yield* replyOf(claude.project(entriesOf([...outs]), { session }));
  });

const askCodex = (cwd: string): Asked =>
  Effect.gen(function* () {
    let session = '';
    const outs = yield* (yield* Codex)
      .create({
        thread: {
          cwd,
          ephemeral: true,
          sandbox: PERMISSIONS.codex.ask.sandbox,
          approvalPolicy: 'never',
        },
        turn: {
          input: [{ type: 'text', text: TEST_PROMPT, text_elements: [] }],
        },
      })
      .pipe(
        Stream.tap((out) =>
          Effect.sync(() => {
            if (out._tag === 'Started') session = out.id;
          }),
        ),
        Stream.runCollect,
        Effect.mapError(({ message }) => message),
      );
    return yield* replyOf(codex.project(entriesOf([...outs]), { session }));
  });

const askAntigravity = (cwd: string): Asked =>
  Effect.gen(function* () {
    const result = yield* (yield* Antigravity)
      .prompt({ cwd, prompt: TEST_PROMPT, mode: 'plan' })
      .pipe(Effect.mapError(({ message }) => message));
    if (result.error !== undefined) return yield* Effect.fail(result.error);
    const text = result.response.trim();
    return text === '' ? NO_WORDS : text;
  });

const ASK: Readonly<Record<Harness, (cwd: string) => Asked>> = {
  claude: askClaude,
  codex: askCodex,
  antigravity: askAntigravity,
};

export const testPrompt = (harness: Harness): Asked =>
  Effect.gen(function* () {
    const cwd = yield* (yield* Disk).scratch;
    return yield* ASK[harness](cwd).pipe(
      Effect.timeoutOrElse({
        duration: ANSWER_WITHIN,
        orElse: () => Effect.fail(`It did not answer within ${ANSWER_WITHIN}`),
      }),
    );
  });
