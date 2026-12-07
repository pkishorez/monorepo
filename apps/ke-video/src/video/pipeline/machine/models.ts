import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  Claude as Harness,
  type ClaudeOptions,
  type Out,
} from '@kestack/ai-toolkit/harness/claude';
import * as HarnessReal from '@kestack/ai-toolkit/harness/claude/real';
import { Context, Duration, Effect, Layer, Option, Stream } from 'effect';
import { Failed } from './process.ts';
import { sherpa, SpeechToText } from './speech/index.ts';

/** Claude, asked one prompt at a time: no tools, nothing kept. */
export class Claude extends Context.Service<
  Claude,
  { readonly ask: (prompt: string) => Effect.Effect<string, Failed> }
>()('ke-video/Claude') {}

/** What a piece of audio says, each word with its start and end in seconds from the piece's start. */
export interface Heard {
  readonly text: string;
  readonly words: ReadonlyArray<{
    readonly text: string;
    readonly start: number;
    readonly end: number;
  }>;
}

/** A speech model loaded, hearing 16 kHz mono samples in [-1, 1]. */
export interface Listener {
  readonly hear: (samples: Float32Array) => Effect.Effect<Heard, Failed>;
}

/** The speech model in a folder: fetched once, then loaded from it. */
export class Ears extends Context.Service<
  Ears,
  {
    readonly installed: (folder: string) => Effect.Effect<boolean>;
    /** Fetches the model into `folder`, reporting how far it is, 0..1, when that is known. */
    readonly install: (
      folder: string,
      progress: (fraction: number | null) => Effect.Effect<void>,
    ) => Effect.Effect<void, Failed>;
    readonly load: (folder: string) => Effect.Effect<Listener, Failed>;
  }
>()('ke-video/Ears') {}

/** How long Claude gets to answer one prompt. */
const ANSWER_WITHIN = Duration.minutes(15);

/** One turn, no tools, no MCP servers, no settings read from disk, nothing kept. */
const ONE_SHOT: ClaudeOptions = {
  tools: [],
  mcpServers: {},
  strictMcpConfig: true,
  settingSources: [],
  persistSession: false,
  maxTurns: 1,
  systemPrompt:
    'You answer one request and nothing else. You have no tools. Reply with exactly what the request asks for, in the shape it asks for.',
};

type Ended = Extract<Out, { readonly _tag: 'Ended' }>;

const answerOf = (ended: Ended): Effect.Effect<string, Failed> => {
  const result = ended.result;
  if (ended.status !== 'completed' || result === undefined)
    return Effect.fail(
      new Failed({
        message: `Claude did not answer: ${ended.error ?? `it ended ${ended.status}`}`,
      }),
    );
  if (result.subtype !== 'success' || result.is_error)
    return Effect.fail(
      new Failed({
        message: `Claude did not answer: ${result.subtype === 'success' ? result.result : result.subtype}`,
      }),
    );
  return Effect.succeed(result.result.trim());
};

/** An empty folder for one prompt, removed once it is answered. */
const tempFolder = Effect.acquireRelease(
  Effect.tryPromise({
    try: () => mkdtemp(join(tmpdir(), 'ke-video-claude-')),
    catch: () => new Failed({ message: 'No temp folder for Claude' }),
  }),
  (folder) =>
    Effect.promise(() => rm(folder, { recursive: true, force: true })),
);

/** Claude Code, one prompt at a time in an empty folder, given 15 minutes to answer. */
export const claude: Layer.Layer<Claude> = Layer.effect(
  Claude,
  Effect.gen(function* () {
    const harness = yield* Harness;
    return {
      ask: (prompt: string) =>
        Effect.gen(function* () {
          const cwd = yield* tempFolder;
          let session: string | null = null;
          const cancel = Effect.suspend(() =>
            session === null
              ? Effect.void
              : Effect.ignore(harness.cancel(session)),
          );
          return yield* harness.create({ cwd, prompt, options: ONE_SHOT }).pipe(
            Stream.tap((out) =>
              out._tag === 'Started'
                ? Effect.sync(() => {
                    session = out.id;
                  })
                : Effect.void,
            ),
            Stream.filter((out): out is Ended => out._tag === 'Ended'),
            Stream.runHead,
            Effect.mapError(
              (error) =>
                new Failed({
                  message: `Claude did not answer: ${error.message}`,
                }),
            ),
            Effect.flatMap(
              Option.match({
                onNone: () =>
                  Effect.fail(
                    new Failed({ message: 'Claude stopped without an answer' }),
                  ),
                onSome: answerOf,
              }),
            ),
            Effect.timeoutOrElse({
              duration: ANSWER_WITHIN,
              orElse: () =>
                Effect.andThen(
                  cancel,
                  Effect.fail(
                    new Failed({
                      message: `Claude did not answer within ${Duration.format(ANSWER_WITHIN)}`,
                    }),
                  ),
                ),
            }),
            Effect.onInterrupt(() => cancel),
          );
        }).pipe(Effect.scoped),
    };
  }),
).pipe(Layer.provide(HarnessReal.layer({ linger: Duration.zero })));

/** Parakeet through sherpa-onnx, from ./speech. */
export const ears: Layer.Layer<Ears> = Layer.effect(
  Ears,
  Effect.gen(function* () {
    const speech = yield* SpeechToText;
    const failed = (error: { readonly message: string }) =>
      new Failed({ message: error.message });
    return {
      installed: speech.installed,
      install: (folder, progress) =>
        speech
          .install(folder, (fetched) =>
            progress(
              fetched.total === null ? null : fetched.done / fetched.total,
            ),
          )
          .pipe(Effect.mapError(failed)),
      load: (folder) =>
        speech.load(folder).pipe(
          Effect.map((recognizer) => ({
            hear: (samples: Float32Array) =>
              recognizer.hear(samples).pipe(Effect.mapError(failed)),
          })),
          Effect.mapError(failed),
        ),
    };
  }),
).pipe(Layer.provide(sherpa()));
