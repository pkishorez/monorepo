import { Effect, Schema } from 'effect';
import { Proof } from 'laymos/story';
import { StdTable } from '@kestack/std-toolkit/db';
import { EntityESchema } from '@kestack/std-toolkit/eschema';
import { TableSnapshot } from '@kestack/std-toolkit/snapshot';

const Board = EntityESchema.make('Board', 'boardId', {
  name: Schema.String,
}).build();
const Task = EntityESchema.make('Task', 'taskId', {
  boardId: Schema.String,
  title: Schema.String,
}).build();

const shipped = StdTable.define('board').primary('pk', 'sk').build();
const shippedBoard = shipped
  .entity(Board)
  .primary({ pk: ['boardId'] })
  .build();
const shippedTask = shipped
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const Shipped = StdTable.make(shipped, {
  boards: shippedBoard,
  tasks: shippedTask,
});
// A refactor forgot to define Board.
const forgetful = StdTable.define('board').primary('pk', 'sk').build();
const forgetfulTask = forgetful
  .entity(Task)
  .primary({ pk: ['boardId'] })
  .build();
const Forgetful = StdTable.make(forgetful, { tasks: forgetfulTask });

export default Proof.make({
  title: 'Dropping an entity whose rows are stored is caught as breaking',
  description:
    'The snapshot sees only the entities the table is made with, so an entity left out looks removed; stored boards would be orphaned.',
  critical: true,
  prepare: Effect.gen(function* () {
    const accepted = TableSnapshot.capture(Shipped);
    yield* Proof.assert(
      'the accepted table has Board and Task, beside its own entities',
      accepted.entities
        .map(({ name }) => name)
        .filter((name) => !name.startsWith('__'))
        .sort()
        .join() === 'Board,Task',
    );
    return { accepted };
  }),
  act: ({ accepted }) =>
    Effect.sync(() => {
      const changes = TableSnapshot.diff(
        accepted,
        TableSnapshot.capture(Forgetful),
      );
      return { changes, rendered: TableSnapshot.renderChanges(changes) };
    }),
  verify: ({ changes }) =>
    Proof.assert(
      'removing Board is breaking',
      changes.some(
        ({ impact, subject, action }) =>
          impact === 'breaking' &&
          subject.name === 'Board' &&
          action === 'removed',
      ),
    ),
});
