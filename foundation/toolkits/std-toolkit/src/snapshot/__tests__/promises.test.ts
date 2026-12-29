import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { ESchema, EntityESchema } from '@kestack/std-toolkit/eschema';
import { TableSnapshot } from '@kestack/std-toolkit/snapshot';
import { Effect, Schema } from 'effect';
import { describe } from 'vitest';
import { check, promise } from '../../core/__tests__/promise.ts';

describe('a hand broken snapshot is refused', () => {
  const Address = ESchema.make('Address', { city: Schema.String }).build();
  const Person = EntityESchema.make('Person', 'personId', {
    name: Schema.String,
    address: Address.schema,
  }).build();

  const table = StdTable.define('people').primary('pk', 'sk').build();
  const person = table.entity(Person).primary().build();
  const App = StdTable.make(table, { people: person });

  promise({
    title: 'A hand-edited snapshot that points at a missing schema is refused',
    description:
      'Parsing checks the document as a whole: a hand-edited file with a dangling reference never becomes a baseline.',
    prepare: Effect.gen(function* () {
      const serialized = yield* TableSnapshot.serialize(
        TableSnapshot.capture(App),
      );
      const document = JSON.parse(JSON.stringify(serialized)) as {
        schemas: { identity: string }[];
      };
      yield* check(
        'the document holds Person and the Address it references, beside its own schemas',
        document.schemas
          .map(({ identity }) => identity)
          .filter((identity) => !identity.startsWith('__'))
          .sort()
          .join() === 'Address,Person',
      );
      return { document };
    }),
    act: ({ document }) =>
      Effect.gen(function* () {
        const edited = {
          ...document,
          schemas: document.schemas.filter(
            ({ identity }) => identity !== 'Address',
          ),
        };
        const parsed = yield* TableSnapshot.parse(edited).pipe(
          Effect.match({
            onFailure: (error) => ({ refused: true, message: error.message }),
            onSuccess: () => ({ refused: false, message: null }),
          }),
        );
        return parsed;
      }),
    verify: ({ refused, message }) =>
      Effect.gen(function* () {
        yield* check('the document is refused', refused);
        yield* check(
          'the refusal names the dangling reference',
          message?.includes('Address') === true,
        );
      }),
  });
});

describe('a new index needs a backfill not a refusal', () => {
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
});

describe('a snapshot saves as json and reads back', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
    dueAt: Schema.NullOr(Schema.DateFromString),
  })
    .evolve('v2', { priority: Schema.Literals(['low', 'high']) }, (v1) => ({
      ...v1,
      priority: 'low' as const,
    }))
    .build();

  const table = StdTable.define('board')
    .primary('pk', 'sk')
    .gsi('GSI1', 'GSI1PK', 'GSI1SK')
    .build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .index('GSI1', 'byPriority', { pk: ['priority'], sk: ['title'] })
    .build();
  const App = StdTable.make(table, { tasks: task });

  promise({
    title:
      'A captured snapshot is plain JSON that reads back as the same snapshot',
    description:
      'Capture describes topology, entities, and every version of every schema in encoded form; serialize, write as JSON, and parse restore it with no code needed.',
    prepare: Effect.sync(() => {
      const captured = TableSnapshot.capture(App);
      return { captured };
    }).pipe(
      Effect.tap(({ captured }) =>
        check(
          'the snapshot lists both Task versions',
          captured.schemas[0]?.versions.length === 2,
        ),
      ),
    ),
    act: ({ captured }) =>
      Effect.gen(function* () {
        const serialized = yield* TableSnapshot.serialize(captured);
        const json = JSON.stringify(serialized);
        const restored = yield* TableSnapshot.parse(JSON.parse(json));
        return { json: JSON.parse(json) as unknown, restored };
      }),
    verify: ({ restored }, { captured }) =>
      Effect.gen(function* () {
        yield* check(
          'the restored snapshot has no changes against the capture',
          TableSnapshot.diff(captured, restored).length === 0,
        );
        yield* check(
          'a Date field is described by what is stored: a string',
          JSON.stringify(restored.schemas[0]?.versions[0]?.shape).includes(
            '"string"',
          ),
        );
      }),
  });
});

describe('adding a version is safe', () => {
  const TaskV1 = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  }).build();
  const TaskV2 = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  })
    .evolve('v2', { priority: Schema.Literals(['low', 'high']) }, (v1) => ({
      ...v1,
      priority: 'low' as const,
    }))
    .build();

  const shipped = StdTable.define('board').primary('pk', 'sk').build();
  const shippedTask = shipped
    .entity(TaskV1)
    .primary({ pk: ['boardId'] })
    .build();
  const Shipped = StdTable.make(shipped, { tasks: shippedTask });
  const next = StdTable.define('board').primary('pk', 'sk').build();
  const nextTask = next
    .entity(TaskV2)
    .primary({ pk: ['boardId'] })
    .build();
  const Next = StdTable.make(next, { tasks: nextTask });

  promise({
    title: 'Adding a version is a safe change',
    description:
      'Every row already stored still decodes, so the diff classifies the new version as safe.',
    prepare: Effect.gen(function* () {
      const accepted = TableSnapshot.capture(Shipped);
      yield* check(
        'the accepted snapshot has Task v1 only',
        accepted.schemas[0]?.versions.length === 1,
      );
      return { accepted };
    }),
    act: ({ accepted }) =>
      Effect.sync(() => {
        const changes = TableSnapshot.diff(
          accepted,
          TableSnapshot.capture(Next),
        );
        return { changes, rendered: TableSnapshot.renderChanges(changes) };
      }),
    verify: ({ changes }) =>
      Effect.gen(function* () {
        yield* check('there is a change to report', changes.length > 0);
        yield* check(
          'every change is safe',
          changes.every(({ impact }) => impact === 'safe'),
        );
        yield* check(
          'the change is the added version v2',
          changes.some(
            ({ subject, action }) =>
              subject.kind === 'version' &&
              subject.version === 'v2' &&
              action === 'added',
          ),
        );
      }),
  });
});

describe('changing a partition key is caught', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    ownerId: Schema.String,
    title: Schema.String,
  }).build();

  const shipped = StdTable.define('board').primary('pk', 'sk').build();
  const shippedTask = shipped
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const Shipped = StdTable.make(shipped, { tasks: shippedTask });
  const rekeyed = StdTable.define('board').primary('pk', 'sk').build();
  const rekeyedTask = rekeyed
    .entity(Task)
    .primary({ pk: ['ownerId'] })
    .build();
  const Rekeyed = StdTable.make(rekeyed, { tasks: rekeyedTask });

  promise({
    title: "Changing an entity's partition key is caught as breaking",
    prepare: Effect.gen(function* () {
      const accepted = TableSnapshot.capture(Shipped);
      yield* check(
        'Task is partitioned by board',
        accepted.entities[0]?.primary.pk.join() === 'boardId',
      );
      return { accepted };
    }),
    act: ({ accepted }) =>
      Effect.sync(() => {
        const changes = TableSnapshot.diff(
          accepted,
          TableSnapshot.capture(Rekeyed),
        );
        return { changes, rendered: TableSnapshot.renderChanges(changes) };
      }),
    verify: ({ changes }) =>
      check(
        'the re-key is breaking',
        changes.some(({ impact }) => impact === 'breaking'),
      ),
  });
});

describe('dropping a stored entity is caught', () => {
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
  const forgetful = StdTable.define('board').primary('pk', 'sk').build();
  const forgetfulTask = forgetful
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const Forgetful = StdTable.make(forgetful, { tasks: forgetfulTask });

  promise({
    title: 'Dropping an entity whose rows are stored is caught as breaking',
    description:
      'The snapshot sees only the entities the table is made with, so an entity left out looks removed; stored boards would be orphaned.',
    prepare: Effect.gen(function* () {
      const accepted = TableSnapshot.capture(Shipped);
      yield* check(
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
      check(
        'removing Board is breaking',
        changes.some(
          ({ impact, subject, action }) =>
            impact === 'breaking' &&
            subject.name === 'Board' &&
            action === 'removed',
        ),
      ),
  });
});

describe('dropping an unshipped version strands its rows', () => {
  const TaskTryingDueDate = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  })
    .evolve('v2', { dueDate: Schema.NullOr(Schema.String) }, (v1) => ({
      ...v1,
      dueDate: null,
    }))
    .build();
  const TaskWithoutDueDate = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  }).build();

  const trialTable = StdTable.define('board').primary('pk', 'sk').build();
  const trialTask = trialTable
    .entity(TaskTryingDueDate)
    .primary({ pk: ['boardId'] })
    .build();
  const Trial = StdTable.make(trialTable, { tasks: trialTask });
  const table = StdTable.define('board').primary('pk', 'sk').build();
  const task = table
    .entity(TaskWithoutDueDate)
    .primary({ pk: ['boardId'] })
    .build();
  const App = StdTable.make(table, { tasks: task });

  promise({
    title:
      'Dropping a version that never shipped strands the rows saved with it',
    description:
      'Nothing freezes a version but an approved snapshot, so a draft is free to drop, but a row stamped with it can no longer be read. Keep drafts on the Memory adapter.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const saved = yield* Trial.entities.tasks
        .insert({ taskId: 't1', boardId: 'work', title: 'Plan', dueDate: null })
        .pipe(Effect.provide(db.layer));
      yield* check('the trial build stored it at v2', saved.meta._v === 'v2');
      return { db, saved };
    }),
    act: ({ db }) =>
      App.entities.tasks.get({ boardId: 'work', taskId: 't1' }).pipe(
        Effect.provide(db.layer),
        Effect.match({
          onFailure: (error) => ({ read: null, reason: error.reason._tag }),
          onSuccess: (read) => ({ read, reason: null }),
        }),
      ),
    verify: ({ read, reason }) =>
      Effect.gen(function* () {
        yield* check('the build without v2 cannot read the row', read === null);
        yield* check(
          'the read fails as DecodeFailed',
          reason === 'DecodeFailed',
        );
      }),
  });
});

describe('editing a shipped version is caught', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  }).build();
  const TaskEditedInPlace = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
    priority: Schema.Literals(['low', 'high']),
  }).build();

  const shipped = StdTable.define('board').primary('pk', 'sk').build();
  const shippedTask = shipped
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const Shipped = StdTable.make(shipped, { tasks: shippedTask });
  const edited = StdTable.define('board').primary('pk', 'sk').build();
  const editedTask = edited
    .entity(TaskEditedInPlace)
    .primary({ pk: ['boardId'] })
    .build();
  const Edited = StdTable.make(edited, { tasks: editedTask });

  promise({
    title: 'Editing a shipped version is caught as breaking',
    description:
      'The types cannot see that v1 changed after rows were written. The snapshot diff can, and a v1 row really no longer decodes.',
    prepare: Effect.gen(function* () {
      const accepted = TableSnapshot.capture(Shipped);
      const shippedRow = {
        _v: 'v1',
        taskId: 't1',
        boardId: 'work',
        title: 'Plan',
      };
      const readByShipped = yield* Schema.decodeUnknownEffect(Task.schema)(
        shippedRow,
      );
      yield* check(
        'the shipped code reads its own row',
        readByShipped.title === 'Plan',
      );
      return { accepted, shippedRow };
    }),
    act: ({ accepted, shippedRow }) =>
      Effect.gen(function* () {
        const changes = TableSnapshot.diff(
          accepted,
          TableSnapshot.capture(Edited),
        );
        const strandedRow = yield* Schema.decodeUnknownEffect(
          TaskEditedInPlace.schema,
        )(shippedRow).pipe(
          Effect.match({
            onFailure: () => 'fails to decode',
            onSuccess: () => 'decodes',
          }),
        );
        return {
          changes,
          rendered: TableSnapshot.renderChanges(changes),
          strandedRow,
        };
      }),
    verify: ({ changes, strandedRow }) =>
      Effect.gen(function* () {
        yield* check(
          'the edit to v1 is classified breaking',
          changes.some(
            ({ impact, subject }) =>
              impact === 'breaking' && subject.version === 'v1',
          ),
        );
        yield* check(
          'and a stored v1 row really is stranded',
          strandedRow === 'fails to decode',
        );
      }),
  });
});
