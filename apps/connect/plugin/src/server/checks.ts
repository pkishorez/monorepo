import { Cause, Effect } from 'effect';

export type Check = Effect.Effect<true | string, unknown>;

const WITHIN = '10 seconds';

const answerOf = (check: Check): Effect.Effect<true | string> =>
  Effect.suspend(() => check).pipe(
    Effect.timeoutOrElse({
      duration: WITHIN,
      orElse: () =>
        Effect.succeed(`A setup check did not answer within ${WITHIN}.`),
    }),
    Effect.catchCause((cause) => {
      const error = Cause.squash(cause);
      return Effect.succeed(
        `A setup check failed: ${error instanceof Error ? error.message : String(error)}`,
      );
    }),
  );

export const failedChecks = (
  checks: ReadonlyArray<Check>,
): Effect.Effect<ReadonlyArray<string>> =>
  Effect.map(
    Effect.forEach(checks, answerOf, { concurrency: 'unbounded' }),
    (answers) => answers.filter((answer) => answer !== true),
  );

export const hasProgram = (program: string, missing: string): Check =>
  Effect.gen(function* () {
    const { isInstalled } = yield* Effect.promise(
      () => import('./node/programs.js'),
    );
    return isInstalled(program) ? true : missing;
  });
