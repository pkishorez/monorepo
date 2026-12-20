import { Arbitrary, Effect, Schema, SchemaAST } from 'effect';
import type { AnyActor, Tagged } from '../../core/index.ts';
import { start } from './cursor.ts';
import type { Cursor } from './cursor.ts';
import { movesOf, opening, report, sending, step } from './moves.ts';
import type { Move } from './moves.ts';
import type { CheckOptions, Generated } from './types.ts';

type Step =
  | { readonly _tag: 'Send'; readonly message: Tagged }
  | { readonly _tag: 'Sampled'; readonly seed: number }
  | { readonly _tag: 'Move'; readonly pick: number };

type Source = Generated<unknown, Tagged>;

interface Failure {
  readonly reason: string;
  readonly lines: ReadonlyArray<string>;
  readonly cursor: Cursor;
}

const arbitraryOf = (source: Source, model?: unknown) =>
  Arbitrary.isArbitrary(source)
    ? source
    : Schema.isSchema(source)
      ? Arbitrary.schema(source)
      : source(model);

const scriptOf = (
  messages: Source | undefined,
): Arbitrary.Arbitrary<ReadonlyArray<Step>> => {
  const pick = Arbitrary.schema(
    Schema.Int.check(Schema.isBetween({ minimum: 0, maximum: 65535 })),
    { shrink: (n) => (n === 0 ? [] : [0]) },
  );
  const move = Arbitrary.map(pick, (pick): Step => ({ _tag: 'Move', pick }));
  if (messages === undefined) return Arbitrary.array(move);
  const message: Arbitrary.Arbitrary<Step> =
    Schema.isSchema(messages) || Arbitrary.isArbitrary(messages)
      ? Arbitrary.map(arbitraryOf(messages), (message): Step => ({
          _tag: 'Send',
          message,
        }))
      : Arbitrary.map(
          Arbitrary.schema(
            Schema.Int.check(
              Schema.isBetween({ minimum: 0, maximum: 2147483647 }),
            ),
            { shrink: () => [] },
          ),
          (seed): Step => ({ _tag: 'Sampled', seed }),
        );
  const moves = Arbitrary.schema(Schema.Boolean, { shrink: () => [] });
  return Arbitrary.array(
    Arbitrary.flatMap(moves, (yes) => (yes ? move : message)),
  );
};

const sample = (source: Source, seed: number, model: unknown) =>
  Arbitrary.sampleEffect(arbitraryOf(source, model), { count: 1, seed }).pipe(
    Effect.map((values) => values[0]!),
    Effect.catch((error) =>
      Effect.die(
        new Error(
          `Story.check: no Message could be generated after ${error.discards} discards`,
        ),
      ),
    ),
  );

export const check = (
  actor: AnyActor,
  mounted: unknown,
  options: CheckOptions<any> = {},
): Effect.Effect<void> => {
  const schema = actor.definition.schemas.message;
  const none =
    schema === undefined ||
    (SchemaAST.isUnion(schema.ast) && schema.ast.types.length === 0);
  const messages: Source | undefined =
    options.messages ?? (none ? undefined : (schema as Schema.Schema<Tagged>));

  const moveOf = (
    each: Step,
    cursor: Cursor,
  ): Effect.Effect<Move | undefined> => {
    if (each._tag === 'Send') return Effect.succeed(sending(each.message));
    if (each._tag === 'Sampled')
      return Effect.map(sample(messages!, each.seed, cursor.model), sending);
    const moves = movesOf(cursor, options);
    return Effect.succeed(
      moves.length === 0 ? undefined : moves[each.pick % moves.length],
    );
  };

  const run = (script: ReadonlyArray<Step>) =>
    Effect.gen(function* () {
      const cursor = start(actor, mounted as never);
      const lines: Array<string> = [];
      const failed = (reason: string) =>
        Effect.fail<Failure>({ reason, lines, cursor });
      const first = step(
        cursor,
        { line: opening(actor, mounted), run: () => {} },
        options,
        lines,
      );
      if (first !== undefined) return yield* failed(first);
      for (const each of script) {
        const move = yield* moveOf(each, cursor);
        if (move === undefined) continue;
        const problem = step(cursor, move, options, lines);
        if (problem !== undefined) return yield* failed(problem);
      }
      return true;
    });

  return Effect.flatMap(
    Arbitrary.checkEffect(scriptOf(messages), run, options),
    (result) =>
      result._tag === 'Passed'
        ? Effect.void
        : Effect.die(
            new Error(
              result._tag === 'Falsified' &&
                result.failure._tag === 'PropertyError'
                ? `${report('check', result.failure.error.reason, result.failure.error.lines, result.failure.error.cursor)}\n\nReplay it with { replay: ${JSON.stringify(result.replay)} }`
                : `Story.check: ${Arbitrary.formatCheckFailure(result)}`,
            ),
          ),
  );
};
