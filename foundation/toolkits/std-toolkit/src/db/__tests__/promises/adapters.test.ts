import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { ESchema, EntityESchema } from '@kestack/std-toolkit/eschema';
import { Effect, Schema, Stream } from 'effect';
import { describe } from 'vitest';
import { budget, check, promise } from '../../../core/__tests__/promise.ts';

describe('a scan sees every stored row', () => {
  const Board = EntityESchema.make('Board', 'boardId', {
    name: Schema.String,
  }).build();
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  }).build();
  const Settings = ESchema.make('Settings', { theme: Schema.String }).build();

  const table = StdTable.define('board').primary('pk', 'sk').build();
  const board = table
    .entity(Board)
    .primary({ pk: ['boardId'] })
    .build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const settings = table.singleEntity(Settings).default({ theme: 'light' });
  const App = StdTable.make(table, { boards: board, tasks: task, settings });

  promise({
    title:
      'A scan sees every stored row of every entity, deleted ones included',
    description:
      'StdTable.scan(App) streams raw stored items in their encoded form, the way the table holds them.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const deleted = yield* Effect.gen(function* () {
        yield* App.entities.boards.insert({ boardId: 'work', name: 'Work' });
        yield* App.entities.tasks.insert({
          taskId: 't1',
          boardId: 'work',
          title: 'Plan',
        });
        yield* App.entities.tasks.insert({
          taskId: 't2',
          boardId: 'work',
          title: 'Review',
        });
        yield* App.entities.settings.set({ theme: 'dark' });
        return yield* App.entities.tasks.delete({
          boardId: 'work',
          taskId: 't2',
        });
      }).pipe(Effect.provide(db.layer));
      yield* check('t2 was deleted', deleted.meta._d === true);
      return { db, deleted };
    }),
    act: ({ db }) =>
      Stream.runCollect(StdTable.scan(App)).pipe(
        Effect.map((rows) => ({ rows })),
        Effect.provide(db.layer),
      ),
    verify: ({ rows }) =>
      Effect.gen(function* () {
        const kinds = rows.map(({ meta }) => meta._e).sort();
        yield* check(
          'every row is there',
          kinds.join() === 'Board,Settings,Task,Task',
        );
        yield* check(
          'the deleted task is there as a tombstone',
          rows.some(
            ({ meta, data }) =>
              meta._e === 'Task' &&
              meta._d &&
              (data as { taskId?: string }).taskId === 't2',
          ),
        );
        yield* check(
          'each row carries its version stamp',
          rows.every(({ data }) => (data as { _v?: string })._v === 'v1'),
        );
        yield* budget('StdTable.scan', '100 millis');
      }),
  });
});

describe('a table dynamodb could not hold is refused', () => {
  const refusal = (define: () => unknown) =>
    Effect.sync(() => {
      try {
        define();
        return 'accepted';
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
    });

  promise({
    title:
      'A table shape that DynamoDB could not hold is refused when it is defined',
    description:
      'Every StdTable keeps to the DynamoDB baseline so any adapter can realize it. The refusal is a thrown error at definition time, before any data exists.',
    prepare: Effect.gen(function* () {
      const fine = yield* refusal(() =>
        StdTable.define('board')
          .primary('pk', 'sk')
          .lsi('LSI1', 'LSI1SK')
          .gsi('GSI1', 'GSI1PK', 'GSI1SK')
          .build(),
      );
      yield* check('a well-formed table is accepted', fine === 'accepted');
      return { fine };
    }),
    act: () =>
      Effect.all({
        sameKeyTwice: refusal(() =>
          StdTable.define('board').primary('pk', 'pk'),
        ),
        reservedAttribute: refusal(() =>
          StdTable.define('board').primary('_v', 'sk'),
        ),
        reusedAttribute: refusal(() =>
          StdTable.define('board').primary('pk', 'sk').lsi('LSI1', 'sk'),
        ),
        slotDefinedTwice: refusal(() =>
          StdTable.define('board')
            .primary('pk', 'sk')
            .gsi('GSI1', 'a', 'b')
            .gsi('GSI1', 'c', 'd'),
        ),
        sixLsis: refusal(() =>
          StdTable.define('board')
            .primary('pk', 'sk')
            .lsi('L1', 's1')
            .lsi('L2', 's2')
            .lsi('L3', 's3')
            .lsi('L4', 's4')
            .lsi('L5', 's5')
            .lsi('L6', 's6'),
        ),
        emptyName: refusal(() =>
          StdTable.define('').primary('pk', 'sk').build(),
        ),
      }),
    verify: (refused) =>
      Effect.gen(function* () {
        for (const [shape, message] of Object.entries(refused)) {
          yield* check(`${shape} is refused`, message !== 'accepted');
        }
        yield* check(
          'the LSI limit names the limit',
          refused.sixLsis.includes('at most 5 LSI'),
        );
      }),
  });
});

describe('an index the table lacks is refused', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
    tags: Schema.Array(Schema.String),
  }).build();

  const refusal = (define: () => unknown) =>
    Effect.sync(() => {
      try {
        define();
        return 'accepted';
      } catch (error) {
        return error instanceof Error ? error.message : String(error);
      }
    });

  promise({
    title:
      'An index the table does not have is refused when you define the entity',
    description:
      'An access pattern must name a slot the table has, and every key path must end at a string or number.',
    prepare: Effect.gen(function* () {
      const table = StdTable.define('board')
        .primary('pk', 'sk')
        .lsi('LSI1', 'LSI1SK')
        .build();
      const fine = yield* refusal(() =>
        table
          .entity(Task)
          .primary({ pk: ['boardId'] })
          .index('LSI1', 'byTitle', { sk: ['title'] })
          .build(),
      );
      yield* check(
        'a placement on existing slots is accepted',
        fine === 'accepted',
      );
      return { fine };
    }),
    act: () =>
      Effect.all({
        missingSlot: refusal(() => {
          const table = StdTable.define('board').primary('pk', 'sk').build();
          return (table.entity(Task).primary({ pk: ['boardId'] }) as any)
            .index('GSI9', 'byTitle', { pk: ['title'] })
            .build();
        }),
        arrayKeyPath: refusal(() => {
          const table = StdTable.define('board').primary('pk', 'sk').build();
          return table
            .entity(Task)
            .primary({ pk: ['tags' as 'boardId'] })
            .build();
        }),
        entityTwice: refusal(() => {
          const table = StdTable.define('board').primary('pk', 'sk').build();
          table
            .entity(Task)
            .primary({ pk: ['boardId'] })
            .build();
          return table
            .entity(Task)
            .primary({ pk: ['boardId'] })
            .build();
        }),
      }),
    verify: (refused) =>
      Effect.gen(function* () {
        yield* check(
          'an index on a slot the table lacks is refused',
          refused.missingSlot.includes('is not defined'),
        );
        yield* check(
          'a key path into an array is refused',
          refused.arrayKeyPath !== 'accepted',
        );
        yield* check(
          'the same entity cannot be placed twice',
          refused.entityTwice.includes('already defined'),
        );
      }),
  });
});

describe('many kinds share one table without mixing', () => {
  const Board = EntityESchema.make('Board', 'boardId', {
    name: Schema.String,
  }).build();
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  }).build();

  const table = StdTable.define('board').primary('pk', 'sk').build();
  const board = table
    .entity(Board)
    .primary({ pk: ['boardId'] })
    .build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const App = StdTable.make(table, { boards: board, tasks: task });

  promise({
    title: 'Boards and tasks share one table and one partition without mixing',
    description:
      'Each entity reads only its own rows, even when a board and its tasks share a partition key and an id.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      yield* App.entities.boards
        .insert({ boardId: 'work', name: 'Work' })
        .pipe(Effect.provide(db.layer));
      yield* Effect.forEach(['t1', 't2'], (taskId) =>
        App.entities.tasks.insert({
          taskId,
          boardId: 'work',
          title: `Task ${taskId}`,
        }),
      ).pipe(Effect.provide(db.layer));
      yield* App.entities.tasks
        .insert({
          taskId: 'work',
          boardId: 'work',
          title: 'Same id as the board',
        })
        .pipe(Effect.provide(db.layer));
      const rows = yield* Stream.runCollect(StdTable.scan(App)).pipe(
        Effect.provide(db.layer),
      );
      yield* check('four rows sit in one table', rows.length === 4);
      return {
        db,
        rows: rows.map(({ pk, sk, meta }) => ({ pk, sk, entity: meta._e })),
      };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const tasks = yield* App.entities.tasks.query('primary', {
          pk: { boardId: 'work' },
          '>=': null,
        });
        const boards = yield* App.entities.boards.query('primary', {
          pk: { boardId: 'work' },
          '>=': null,
        });
        const theBoard = yield* App.entities.boards.get({ boardId: 'work' });
        const theTask = yield* App.entities.tasks.get({
          boardId: 'work',
          taskId: 'work',
        });
        return {
          tasks: tasks.items.map(({ value }) => value.taskId),
          boards: boards.items.map(({ value }) => value.name),
          theBoard: theBoard?.value ?? null,
          theTask: theTask?.value ?? null,
        };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ tasks, boards, theBoard, theTask }) =>
      Effect.gen(function* () {
        yield* check(
          'the task query sees only tasks',
          tasks.join() === 't1,t2,work',
        );
        yield* check(
          'the board query sees only the board',
          boards.join() === 'Work',
        );
        yield* check(
          'a board and a task with the same id do not collide',
          theBoard?.name === 'Work' &&
            theTask?.title === 'Same id as the board',
        );
      }),
  });
});

describe('a batch can depend on another row', () => {
  const Board = EntityESchema.make('Board', 'boardId', {
    archived: Schema.Boolean,
  }).build();
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  }).build();

  const table = StdTable.define('board').primary('pk', 'sk').build();
  const board = table
    .entity(Board)
    .primary({ pk: ['boardId'] })
    .build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const App = StdTable.make(table, { boards: board, tasks: task });

  const addTo = (boardId: string, taskId: string) =>
    Effect.gen(function* () {
      const boardIsOpen = yield* App.entities.boards.tx.check(
        { boardId },
        (current) => !current.archived,
      );
      const add = yield* App.entities.tasks.tx.insert({
        taskId,
        boardId,
        title: 'New',
      });
      return yield* App.transact([boardIsOpen, add]).pipe(
        Effect.match({
          onFailure: (error) =>
            error.reason._tag === 'TransactFailed'
              ? error.reason.operations.map(({ status }) => status).join()
              : error.reason._tag,
          onSuccess: ([checked, added]) =>
            `committed: check=${checked}, added=${added.value.taskId}`,
        }),
      );
    });

  promise({
    title: 'A batch can write only while another row still holds',
    description:
      'tx.check reads the board at commit time and applies the invariant; the check writes nothing and yields null in the result.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const boards = yield* Effect.all([
        App.entities.boards.insert({ boardId: 'work', archived: false }),
        App.entities.boards.insert({ boardId: 'old', archived: true }),
      ]).pipe(Effect.provide(db.layer));
      yield* check(
        'one open and one archived board exist; "gone" was never created',
        boards
          .map(({ value }) => `${value.boardId}:${value.archived}`)
          .join() === 'work:false,old:true',
      );
      return { db, boards: boards.map(({ value }) => value) };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const open = yield* addTo('work', 't1');
        const archived = yield* addTo('old', 't2');
        const missing = yield* addTo('gone', 't3');
        const stored = yield* Effect.all([
          App.entities.tasks.get({ boardId: 'work', taskId: 't1' }),
          App.entities.tasks.get({ boardId: 'old', taskId: 't2' }),
          App.entities.tasks.get({ boardId: 'gone', taskId: 't3' }),
        ]);
        return {
          open,
          archived,
          missing,
          stored: stored.map((entity) => entity?.value.taskId ?? null),
        };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ open, archived, missing, stored }) =>
      Effect.gen(function* () {
        yield* check(
          'the open board takes the task, and the check yields null',
          open === 'committed: check=null, added=t1',
        );
        yield* check(
          'the archived board refuses',
          archived === 'refused,not-evaluated',
        );
        yield* check(
          'a board that does not exist is missing',
          missing === 'missing,not-evaluated',
        );
        yield* check(
          'only the task on the open board was written',
          stored.join() === 't1,,',
        );
      }),
  });
});

describe('a batch dynamodb would refuse fails everywhere', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  }).build();

  const table = StdTable.define('board').primary('pk', 'sk').build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const App = StdTable.make(table, { tasks: task });
  const otherTable = StdTable.define('archive').primary('pk', 'sk').build();
  const archivedTask = otherTable
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const Archive = StdTable.make(otherTable, { tasks: archivedTask });

  const reasonOf = <A, R>(
    batch: Effect.Effect<A, { readonly reason: { readonly _tag: string } }, R>,
  ) =>
    batch.pipe(
      Effect.match({
        onFailure: (error) => error.reason._tag,
        onSuccess: () => 'committed',
      }),
    );

  promise({
    title:
      'A batch DynamoDB would refuse is refused on Memory too, before anything is written',
    description:
      'Two ops on one item, more than 100 ops, or an op from another table: the same program must fail the same way on every adapter.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const archive = Memory.bind(Archive);
      const t1 = yield* App.entities.tasks
        .insert({ taskId: 't1', boardId: 'work', title: 'Plan' })
        .pipe(Effect.provide(db.layer));
      yield* check('t1 exists with its first title', t1.value.title === 'Plan');
      return { db, archive, t1 };
    }),
    act: ({ db, archive }) =>
      Effect.gen(function* () {
        const key = { boardId: 'work', taskId: 't1' };
        const sameItemTwice = yield* reasonOf(
          Effect.gen(function* () {
            const rename = yield* App.entities.tasks.tx.update(key, {
              title: 'Renamed',
            });
            const guard = yield* App.entities.tasks.tx.exists(key);
            return yield* App.transact([rename, guard]);
          }),
        );
        const tooMany = yield* reasonOf(
          Effect.gen(function* () {
            const ops = yield* Effect.forEach(
              Array.from({ length: 101 }, (_, i) => `n${i}`),
              (taskId) =>
                App.entities.tasks.tx.insert({
                  taskId,
                  boardId: 'bulk',
                  title: taskId,
                }),
            );
            return yield* App.transact(ops);
          }),
        );
        const foreign = yield* reasonOf(
          Effect.gen(function* () {
            const op = yield* Archive.entities.tasks.tx
              .insert({ taskId: 'a1', boardId: 'work', title: 'Old' })
              .pipe(Effect.provide(archive.layer));
            return yield* App.transact([op as never]);
          }),
        );
        const stored = yield* App.entities.tasks.get(key);
        const bulk = yield* App.entities.tasks.query('primary', {
          pk: { boardId: 'bulk' },
          '>=': null,
        });
        return {
          sameItemTwice,
          tooMany,
          foreign,
          title: stored?.value.title,
          bulkWritten: bulk.items.length,
        };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ sameItemTwice, tooMany, foreign, title, bulkWritten }) =>
      Effect.gen(function* () {
        yield* check(
          'two ops on one item fail as DuplicateTransactionTarget',
          sameItemTwice === 'DuplicateTransactionTarget',
        );
        yield* check(
          '101 ops fail as TransactionTooLarge',
          tooMany === 'TransactionTooLarge',
        );
        yield* check(
          'an op from another table fails as ForeignTransactionItem',
          foreign === 'ForeignTransactionItem',
        );
        yield* check(
          'nothing was written',
          title === 'Plan' && bulkWritten === 0,
        );
      }),
  });
});

describe('a batch lands whole or not at all', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
    status: Schema.Literals(['open', 'done']),
  }).build();

  const table = StdTable.define('board').primary('pk', 'sk').build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const App = StdTable.make(table, { tasks: task });

  promise({
    title: 'A batch with one refused write writes nothing at all',
    description:
      'transact applies every op or none, and the failure reports one status per op so the caller can see which one refused.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      yield* App.entities.tasks
        .insert({
          taskId: 't1',
          boardId: 'work',
          title: 'Plan',
          status: 'open',
        })
        .pipe(Effect.provide(db.layer));
      yield* App.entities.tasks
        .insert({
          taskId: 't2',
          boardId: 'work',
          title: 'Review',
          status: 'open',
        })
        .pipe(Effect.provide(db.layer));
      const before = yield* App.entities.tasks
        .query('primary', { pk: { boardId: 'work' }, '>=': null })
        .pipe(Effect.provide(db.layer));
      yield* check('two open tasks exist', before.items.length === 2);
      return { db, before: before.items.map(({ value }) => value) };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const finish = yield* App.entities.tasks.tx.update(
          { boardId: 'work', taskId: 't1' },
          { status: 'done' },
        );
        const add = yield* App.entities.tasks.tx.insert({
          taskId: 't3',
          boardId: 'work',
          title: 'Ship',
          status: 'open',
        });
        const duplicate = yield* App.entities.tasks.tx.insert({
          taskId: 't2',
          boardId: 'work',
          title: 'Again',
          status: 'open',
        });
        const statuses = yield* App.transact([finish, add, duplicate]).pipe(
          Effect.match({
            onFailure: (error) =>
              error.reason._tag === 'TransactFailed'
                ? error.reason.operations.map(({ status, detail }) =>
                    detail ? `${status} (${detail})` : status,
                  )
                : [error.reason._tag],
            onSuccess: () => null,
          }),
        );
        const after = yield* App.entities.tasks.query('primary', {
          pk: { boardId: 'work' },
          '>=': null,
        });
        return { statuses, after: after.items.map(({ value }) => value) };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ statuses, after }) =>
      Effect.gen(function* () {
        yield* check('the batch failed', statuses !== null);
        yield* check(
          'the report blames the third op',
          statuses?.[2]?.startsWith('missing') === true,
        );
        yield* check(
          't1 is still open',
          after.find(({ taskId }) => taskId === 't1')?.status === 'open',
        );
        yield* check('t3 was not added', after.length === 2);
      }),
  });
});

describe('a refused batch reports guards honestly', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  }).build();

  const table = StdTable.define('board').primary('pk', 'sk').build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const App = StdTable.make(table, { tasks: task });

  promise({
    title:
      'When a batch is refused, a guard that never held is not reported as passed',
    description:
      "`passed` means the op's condition held. A guard whose `_u` already moved never held, so the report must not say it passed.",
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const seen = yield* App.entities.tasks
        .insert({ taskId: 't1', boardId: 'work', title: 'Plan' })
        .pipe(Effect.provide(db.layer));
      const theirs = yield* App.entities.tasks
        .getAndUpdate({ boardId: 'work', taskId: 't1' }, { title: 'Plan it' })
        .pipe(Effect.provide(db.layer));
      yield* check('t1 moved after our read', theirs.meta._u > seen.meta._u);
      return { db, seen };
    }),
    act: ({ db, seen }) =>
      Effect.gen(function* () {
        const guard = yield* App.entities.tasks.tx.unchanged(seen);
        const finish = yield* App.entities.tasks.tx.update(
          { boardId: 'work', taskId: 't9' },
          { title: 'Done' },
        );
        const statuses = yield* App.transact([guard, finish]).pipe(
          Effect.match({
            onFailure: (error) =>
              error.reason._tag === 'TransactFailed'
                ? error.reason.operations.map(({ status }) => status)
                : [error.reason._tag],
            onSuccess: () => null,
          }),
        );
        return { statuses };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ statuses }) =>
      Effect.gen(function* () {
        yield* check('the batch failed', statuses !== null);
        yield* check(
          'the missing task is reported missing',
          statuses?.[1] === 'missing',
        );
        yield* check(
          'the stale guard is reported stale or not-evaluated, never passed',
          statuses?.[0] === 'stale' || statuses?.[0] === 'not-evaluated',
        );
      }),
  });
});

describe('moving a task between boards is one change', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  }).build();

  const table = StdTable.define('board').primary('pk', 'sk').build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const App = StdTable.make(table, { tasks: task });

  promise({
    title:
      'Moving a task between boards lands both writes under one update stamp',
    description:
      'A key cannot change in an update, so a move is an insert on the new board plus a delete on the old one, committed together.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const onWork = yield* App.entities.tasks
        .insert({ taskId: 't1', boardId: 'work', title: 'Plan' })
        .pipe(Effect.provide(db.layer));
      yield* check('the task is on work', onWork.meta._d === false);
      return { db, onWork };
    }),
    act: ({ db, onWork }) =>
      Effect.gen(function* () {
        const arrive = yield* App.entities.tasks.tx.insert({
          ...onWork.value,
          boardId: 'home',
        });
        const leave = yield* App.entities.tasks.tx.delete({
          boardId: 'work',
          taskId: 't1',
        });
        const [arrived, left] = yield* App.transact([arrive, leave]);
        const home = yield* App.entities.tasks.get({
          boardId: 'home',
          taskId: 't1',
        });
        const work = yield* App.entities.tasks.get({
          boardId: 'work',
          taskId: 't1',
        });
        return { arrived, left, home, work };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ arrived, left, home, work }) =>
      Effect.gen(function* () {
        yield* check('the task is live on home', home?.meta._d === false);
        yield* check(
          'the old copy is a tombstone on work',
          work?.meta._d === true,
        );
        yield* check(
          'both writes carry one update stamp',
          arrived.meta._u === left.meta._u && home?.meta._u === arrived.meta._u,
        );
        yield* budget('StdTable.transact', '50 millis');
      }),
  });
});
