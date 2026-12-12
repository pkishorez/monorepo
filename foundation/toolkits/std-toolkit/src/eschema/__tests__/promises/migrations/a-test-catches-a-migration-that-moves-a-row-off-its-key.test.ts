import { Effect, Schema } from 'effect';
import { check, promise } from '../../../../core/__tests__/promise.ts';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';

const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
})
  .evolve('v2', { done: Schema.Boolean }, (v1) => ({
    ...v1,
    boardId: v1.boardId.toLowerCase(),
    done: false,
  }))
  .build();

const outcome = (check: Promise<void>) =>
  Effect.promise(() =>
    check.then(
      () => ({ failed: false, message: '' }),
      (error: Error) => ({ failed: true, message: error.message }),
    ),
  );

promise({
  title: 'A test catches a migration that moves an old row off its key',
  description:
    'A row is stored under keys read from its value. The table test names each entity’s partition-key paths as `unchanged`, so a migration that rewrites one fails before `get` and `query` silently stop finding the row.',
  prepare: outcome(expectUpgradable(Task)).pipe(
    Effect.tap(({ failed }) =>
      check(
        'without its keys named, the migration looks fine: every row decodes',
        !failed,
      ),
    ),
  ),
  act: () => outcome(expectUpgradable(Task, { unchanged: ['boardId'] })),
  verify: ({ failed, message }) =>
    Effect.gen(function* () {
      yield* check('with the partition key named, it fails', failed);
      yield* check(
        'it names the version and the key that moved',
        message.includes('Task v1 → v2: unchanged failed: boardId changed'),
      );
    }),
});
