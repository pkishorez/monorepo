import { Effect, Schema } from 'effect';
import { check, promise } from '../../../core/__tests__/promise.ts';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { TableSnapshot } from '@kestack/std-toolkit/snapshot';

const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
  assignee: Schema.String,
}).build();

const shipped = StdTable.define('board')
  .primary('pk', 'sk')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();
const shippedTask = shipped
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const Shipped = StdTable.make(shipped, { tasks: shippedTask });
const withPattern = StdTable.define('board')
  .primary('pk', 'sk')
  .gsi('GSI1', 'GSI1PK', 'GSI1SK')
  .build();
const patternTask = withPattern
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .index('GSI1', 'byAssignee', { pk: ['assignee'], sk: ['title'] })
  .build();
const WithPattern = StdTable.make(withPattern, { tasks: patternTask });

promise({
  title: 'A new index on an existing entity needs a backfill, not a refusal',
  description:
    'Rows already stored have no keys for the new pattern until they are reindexed; nothing is lost, so the deploy may proceed with a warning.',
  prepare: Effect.gen(function* () {
    const accepted = TableSnapshot.capture(Shipped);
    yield* check(
      'the accepted Task has only its primary pattern',
      accepted.entities[0]?.accessPatterns.length === 1,
    );
    return { accepted };
  }),
  act: ({ accepted }) =>
    Effect.sync(() => {
      const changes = TableSnapshot.diff(
        accepted,
        TableSnapshot.capture(WithPattern),
      );
      return { changes, rendered: TableSnapshot.renderChanges(changes) };
    }),
  verify: ({ changes }) =>
    Effect.gen(function* () {
      yield* check(
        'the added pattern requires backfill',
        changes.some(
          ({ impact, subject, action }) =>
            impact === 'requires-backfill' &&
            subject.kind === 'access-pattern' &&
            action === 'added',
        ),
      );
      yield* check(
        'nothing is breaking',
        changes.every(({ impact }) => impact !== 'breaking'),
      );
    }),
});
