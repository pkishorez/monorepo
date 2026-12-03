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
import { type Harness, PERMISSIONS } from '../../../../plugin.ts';
import { Disk } from '../../disk/contract/index.ts';
import type { Edges } from './edges.ts';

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

type Project<O> = (
  entries: ReadonlyArray<Entry<O>>,
  context: { readonly session: string },
) => ReadonlyArray<Message>;

const idOf = (out: { readonly _tag: string }) =>
  out._tag === 'Started' && 'id' in out && typeof out.id === 'string'
    ? out.id
    : null;

export const answerOf = <O extends { readonly _tag: string }, E, R>(
  project: Project<O>,
  outs: Stream.Stream<O, E, R>,
  message: (error: E) => string,
): Effect.Effect<string, string, R> =>
  Effect.gen(function* () {
    const all = [
      ...(yield* Stream.runCollect(outs).pipe(Effect.mapError(message))),
    ];
    const session = all.map(idOf).find((id) => id !== null) ?? '';
    return yield* replyOf(project(entriesOf(all), { session }));
  });

export const byMessage = ({ message }: { readonly message: string }) => message;

const askClaude = (cwd: string, prompt: string): Asked =>
  Effect.gen(function* () {
    const service = yield* Claude;
    return yield* answerOf(
      claude.project,
      service.create({
        cwd,
        prompt,
        options: { persistSession: false, permissionMode: 'plan' },
      }),
      byMessage,
    );
  });

const askCodex = (cwd: string, prompt: string): Asked =>
  Effect.gen(function* () {
    const service = yield* Codex;
    return yield* answerOf(
      codex.project,
      service.create({
        thread: {
          cwd,
          ephemeral: true,
          sandbox: PERMISSIONS.codex.ask.sandbox,
          approvalPolicy: 'never',
        },
        turn: { input: [{ type: 'text', text: prompt, text_elements: [] }] },
      }),
      byMessage,
    );
  });

const askAntigravity = (cwd: string, prompt: string): Asked =>
  Effect.gen(function* () {
    const result = yield* (yield* Antigravity)
      .prompt({ cwd, prompt, mode: 'plan' })
      .pipe(Effect.mapError(({ message }) => message));
    if (result.error !== undefined) return yield* Effect.fail(result.error);
    const text = result.response.trim();
    return text === '' ? NO_WORDS : text;
  });

const ASK: Readonly<Record<Harness, (cwd: string, prompt: string) => Asked>> = {
  claude: askClaude,
  codex: askCodex,
  antigravity: askAntigravity,
};

export const askHarness = (
  harness: Harness,
  cwd: string,
  prompt: string,
): Asked =>
  ASK[harness](cwd, prompt).pipe(
    Effect.timeoutOrElse({
      duration: ANSWER_WITHIN,
      orElse: () => Effect.fail(`It did not answer within ${ANSWER_WITHIN}`),
    }),
  );

export const testPrompt = (harness: Harness): Asked =>
  Effect.gen(function* () {
    const cwd = yield* (yield* Disk).scratch;
    return yield* askHarness(harness, cwd, TEST_PROMPT);
  });
