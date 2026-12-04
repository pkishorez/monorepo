import { Duration, Effect, Layer, Option, Stream } from 'effect';
import {
  Claude as Harness,
  type ClaudeOptions,
  type Out,
} from '@kestack/ai-toolkit/harness/claude';
import * as HarnessReal from '@kestack/ai-toolkit/harness/claude/real';
import { Disk } from '../../disk/contract/index.ts';
import { EdgeFailed, Programs } from '../../programs/contract/index.ts';
import { Claude } from '../contract/index.ts';

const ANSWER_WITHIN = Duration.minutes(15);

const FOLDER = 'claude';

const SYSTEM =
  'You answer one request and nothing else. You have no tools. Reply with exactly what the request asks for, in the shape it asks for.';

export const ONE_SHOT: ClaudeOptions = {
  tools: [],
  mcpServers: {},
  strictMcpConfig: true,
  settingSources: [],
  persistSession: false,
  maxTurns: 1,
  systemPrompt: SYSTEM,
};

type Ended = Extract<Out, { readonly _tag: 'Ended' }>;

const answerOf = (ended: Ended): Effect.Effect<string, EdgeFailed> => {
  const result = ended.result;
  if (ended.status !== 'completed' || result === undefined)
    return Effect.fail(
      new EdgeFailed({
        message: `Claude did not answer: ${ended.error ?? `it ended ${ended.status}`}`,
      }),
    );
  if (result.subtype !== 'success' || result.is_error)
    return Effect.fail(
      new EdgeFailed({
        message: `Claude did not answer: ${result.subtype === 'success' ? result.result : result.subtype}`,
      }),
    );
  return Effect.succeed(result.result);
};

export const oneShot = Layer.effect(
  Claude,
  Effect.gen(function* () {
    const harness = yield* Harness;
    const disk = yield* Disk;
    const { has } = yield* Programs;
    yield* disk.folder(FOLDER);
    const cwd = disk.at(FOLDER);
    return Claude.of({
      ready: Effect.flatMap(has('claude', ['--version']), (found) =>
        found ? Effect.void : Effect.fail(Claude.missing),
      ),
      ask: (prompt) =>
        Effect.suspend(() => {
          let session: string | null = null;
          const cancel = Effect.suspend(() =>
            session === null
              ? Effect.void
              : Effect.ignore(harness.cancel(session)),
          );
          return harness.create({ cwd, prompt, options: ONE_SHOT }).pipe(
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
                new EdgeFailed({
                  message: `Claude did not answer: ${error.message}`,
                }),
            ),
            Effect.flatMap(
              Option.match({
                onNone: () =>
                  Effect.fail(
                    new EdgeFailed({
                      message: 'Claude stopped without an answer',
                    }),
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
                    new EdgeFailed({
                      message: `Claude did not answer within ${Duration.format(ANSWER_WITHIN)}`,
                    }),
                  ),
                ),
            }),
            Effect.onInterrupt(() => cancel),
          );
        }),
    });
  }),
);

export const realClaude = oneShot.pipe(
  Layer.provide(HarnessReal.layer({ linger: Duration.zero })),
);
