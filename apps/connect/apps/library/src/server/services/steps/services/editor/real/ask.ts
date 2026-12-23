import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Effect, Schema, Stream } from 'effect';
import type { Scope } from 'effect';
import type {
  ClaudeError,
  ClaudeOptions,
  ClaudeService,
  Out,
} from '@kestack/ai-toolkit/harness/claude';
import { ToolGone } from '../../../../programs/contract/index.ts';
import { EditorFailed } from '../contract/index.ts';
import { SYSTEM } from './prompts.ts';

const MODEL = 'sonnet';
const ANSWER_WITHIN = '15 minutes';
const NOT_INSTALLED = /not installed/i;

export interface ClaudeGiven {
  readonly make: Effect.Effect<ClaudeService, never, Scope.Scope>;
  readonly env: Effect.Effect<Readonly<Record<string, string | undefined>>>;
}

const failed = (why: string) => new EditorFailed({ why });

const gone = (state: ToolGone['state']) =>
  new ToolGone({ tool: 'Claude Code', state });

const optionsFor = (
  env: Readonly<Record<string, string | undefined>>,
  answer: Schema.Codec<unknown, unknown>,
): ClaudeOptions => ({
  model: MODEL,
  systemPrompt: SYSTEM,
  tools: [],
  permissionMode: 'dontAsk',
  settingSources: [],
  strictMcpConfig: true,
  persistSession: false,
  env,
  outputFormat: {
    type: 'json_schema',
    schema: { ...Schema.toJsonSchemaDocument(answer).schema },
  },
});

const emptyFolder = Effect.acquireRelease(
  Effect.tryPromise({
    try: () => mkdtemp(join(tmpdir(), 'library-editor-')),
    catch: () => failed('An empty folder for Claude could not be made'),
  }),
  (folder) =>
    Effect.promise(() => rm(folder, { recursive: true, force: true })),
);

const notStarted = ({ message }: ClaudeError) =>
  NOT_INSTALLED.test(message)
    ? gone('Missing')
    : failed(`Claude did not answer: ${message}`);

const isSignedOut = (out: Out) =>
  out._tag === 'Record' &&
  out.record.type === 'assistant' &&
  out.record.error === 'authentication_failed';

const answerIn = (outs: ReadonlyArray<Out>) => {
  if (outs.some(isSignedOut)) return Effect.fail(gone('SignedOut'));
  const ended = outs.find((out) => out._tag === 'Ended');
  const result = ended?.result;
  if (result?.subtype === 'success' && !result.is_error)
    return Effect.succeed(result.structured_output);
  const why =
    result === undefined
      ? (ended?.error ?? 'it stopped')
      : result.subtype === 'success'
        ? result.result
        : result.errors.join(' ') || result.subtype;
  return Effect.fail(failed(`Claude did not answer: ${why.slice(0, 300)}`));
};

export const askClaude = <A>(
  { make, env }: ClaudeGiven,
  prompt: string,
  answer: Schema.Codec<A, unknown>,
): Effect.Effect<A, EditorFailed | ToolGone> =>
  Effect.scoped(
    Effect.gen(function* () {
      const claude = yield* make;
      const cwd = yield* emptyFolder;
      const outs = yield* claude
        .run({ cwd, prompt, options: optionsFor(yield* env, answer) })
        .pipe(Stream.runCollect, Effect.mapError(notStarted));
      const json = yield* answerIn(outs);
      return yield* Effect.mapError(
        Schema.decodeUnknownEffect(answer)(json),
        () => failed('Claude gave an answer that could not be read'),
      );
    }),
  ).pipe(
    Effect.timeoutOrElse({
      duration: ANSWER_WITHIN,
      orElse: () => Effect.fail(failed('Claude took too long to answer')),
    }),
  );
