import { Migrations } from '../../migrations/index.js';
import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import { StdTable } from '@kestack/std-toolkit/table';
import { Memory } from '@kestack/std-toolkit/memory';
import { SQLite } from '@kestack/std-toolkit/sqlite';
import { NodeSQLite } from '@kestack/std-toolkit/sqlite/node';
import {
  ESchema,
  EntityESchema,
  findOutdatedVersion,
} from '@kestack/std-toolkit/eschema';
import { TableSnapshot } from '@kestack/std-toolkit/snapshot';
import { Effect, Fiber, Schema, Stream } from 'effect';
import { describe } from 'vitest';
import { check, promise } from '../../../core/__tests__/promise.ts';

describe('a safe shape change keeps every saved task readable', () => {
  const TaskV1 = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  }).build();
  const lastReleaseTable = StdTable.define('board').primary('pk', 'sk').build();
  const oldTask = lastReleaseTable
    .entity(TaskV1)
    .primary({ pk: ['boardId'] })
    .build();
  const LastRelease = StdTable.make(lastReleaseTable, { tasks: oldTask });

  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  })
    .evolve(
      'v2',
      { priority: Schema.Literals(['low', 'normal', 'high']) },
      (v1) => ({
        ...v1,
        priority: 'normal' as const,
      }),
    )
    .build();
  const table = StdTable.define('board').primary('pk', 'sk').build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const App = StdTable.make(table, { tasks: task });

  promise({
    title:
      'A shape change the deploy check calls safe leaves every task saved before it readable',
    description:
      'Last release saved tasks in a SQLite database. This release adds a field: the snapshot diff calls it safe, every old task reads in the new shape, and the next save stores it there.',
    prepare: Effect.gen(function* () {
      const database = NodeSQLite.database({ path: ':memory:' });
      yield* Effect.addFinalizer(() => Effect.sync(() => database.close?.()));
      yield* SQLite.setup(Migrations.make(LastRelease), {
        database,
        tableName: 'board',
        mode: 'persistent',
      });
      const lastReleaseDb = SQLite.layer(LastRelease, {
        database,
        tableName: 'board',
      });
      yield* Effect.forEach(
        [
          { boardId: 'work', taskId: 't1', title: 'Write the plan' },
          { boardId: 'work', taskId: 't2', title: 'Review it' },
        ],
        (value) => LastRelease.entities.tasks.insert(value),
      ).pipe(Effect.provide(lastReleaseDb));
      const storedBefore = yield* Stream.runCollect(
        StdTable.scan(LastRelease),
      ).pipe(Effect.provide(lastReleaseDb));
      yield* check(
        'last release saved two tasks at v1, with no priority',
        storedBefore.length === 2 &&
          storedBefore.every(
            ({ data }) => data._v === 'v1' && !('priority' in data),
          ),
      );
      const accepted = TableSnapshot.capture(LastRelease);
      return {
        db: SQLite.layer(App, { database, tableName: 'board' }),
        accepted,
        storedBefore,
      };
    }),
    act: ({ db, accepted }) =>
      Effect.gen(function* () {
        const changes = TableSnapshot.diff(
          accepted,
          TableSnapshot.capture(App),
        );
        const board = yield* App.entities.tasks.query('primary', {
          pk: { boardId: 'work' },
          '>=': null,
        });
        yield* App.entities.tasks.getAndUpdate(
          { boardId: 'work', taskId: 't1' },
          { priority: 'high' },
        );
        const storedAfter = yield* Stream.runCollect(StdTable.scan(App));
        return {
          changes: changes.map(({ impact, action }) => ({ impact, action })),
          board: board.items.map(({ value }) => value),
          storedAfter,
        };
      }).pipe(Effect.provide(db)),
    verify: ({ changes, board, storedAfter }) =>
      Effect.gen(function* () {
        yield* check(
          'the deploy check finds the change and calls it safe',
          changes.length > 0 &&
            changes.every(({ impact }) => impact === 'safe'),
        );
        yield* check(
          'both old tasks read in the new shape, with the default priority',
          board.length === 2 &&
            board.every(({ priority }) => priority === 'normal') &&
            board.map(({ title }) => title).join() ===
              'Write the plan,Review it',
        );
        const byId = new Map(
          storedAfter.map((item) => [item.data.taskId, item.data]),
        );
        yield* check(
          'the task saved again is stored at v2 with its new priority',
          byId.get('t1')?._v === 'v2' && byId.get('t1')?.priority === 'high',
        );
        yield* check(
          'the task nobody touched is still stored as it was',
          byId.get('t2')?._v === 'v1' &&
            !('priority' in (byId.get('t2') ?? {})),
        );
      }),
  });
});

describe('a value json cannot hold is refused when saved', () => {
  const Reading = EntityESchema.make('Reading', 'readingId', {
    sample: ESchema.fromType<{ readonly value: number }>(),
  }).build();

  const table = StdTable.define('readings').primary('pk', 'sk').build();
  const readings = table.entity(Reading).primary().build();
  const App = StdTable.make(table, { readings });

  promise({
    title: 'A value JSON cannot hold is refused when it is saved',
    description:
      'JSON stores NaN as null, so a row holding it would never read again. Every save checks the stored form first, on every database, and names the field.',
    prepare: Effect.gen(function* () {
      const db = Memory.layer(App);
      const saved = yield* App.entities.readings
        .insert({ readingId: 'r1', sample: { value: 21.5 } })
        .pipe(Effect.provide(db));
      yield* check('a finite reading saves', saved.value.sample.value === 21.5);
      return { db };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const refused = yield* App.entities.readings
          .insert({ readingId: 'r2', sample: { value: NaN } })
          .pipe(
            Effect.match({
              onFailure: (error) =>
                `${error.reason._tag}: ${String(error.reason.cause ?? error)}`,
              onSuccess: () => null,
            }),
          );
        const stored = yield* App.entities.readings.get({ readingId: 'r2' });
        return { refused, stored };
      }).pipe(Effect.provide(db)),
    verify: ({ refused, stored }) =>
      Effect.gen(function* () {
        yield* check(
          'the save fails as an encode failure, naming the field',
          refused?.startsWith('EncodeFailed:') === true &&
            refused.includes('/sample/value') &&
            refused.includes('NaN is not a JSON number'),
        );
        yield* check('nothing was stored', stored === null);
      }),
  });
});

describe('a board of mixed versions lists in one shape', () => {
  const TaskV1 = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  }).build();
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  })
    .evolve('v2', { priority: Schema.Literals(['low', 'high']) }, (v1) => ({
      ...v1,
      priority: 'low' as const,
    }))
    .build();

  const lastRelease = StdTable.define('board').primary('pk', 'sk').build();
  const oldTask = lastRelease
    .entity(TaskV1)
    .primary({ pk: ['boardId'] })
    .build();
  const LastRelease = StdTable.make(lastRelease, { tasks: oldTask });
  const table = StdTable.define('board').primary('pk', 'sk').build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const App = StdTable.make(table, { tasks: task });

  promise({
    title:
      'A board of tasks saved at different versions lists every task in the latest shape',
    description:
      'Each row is migrated from its own version, so a query never mixes shapes.',
    prepare: Effect.gen(function* () {
      const db = Memory.layer(App);
      yield* Effect.gen(function* () {
        yield* LastRelease.entities.tasks.insert({
          taskId: 't1',
          boardId: 'work',
          title: 'Old one',
        });
        yield* LastRelease.entities.tasks.insert({
          taskId: 't2',
          boardId: 'work',
          title: 'Old two',
        });
        yield* App.entities.tasks.insert({
          taskId: 't3',
          boardId: 'work',
          title: 'New',
          priority: 'high',
        });
      }).pipe(Effect.provide(db));
      const rows = yield* Stream.runCollect(StdTable.scan(App)).pipe(
        Effect.provide(db),
      );
      const versions = rows.map(({ data }) => data._v).sort();
      yield* check(
        'two v1 rows and one v2 row are stored',
        versions.join() === 'v1,v1,v2',
      );
      return { db, storedVersions: versions };
    }),
    act: ({ db }) =>
      App.entities.tasks
        .query('primary', { pk: { boardId: 'work' }, '>=': null })
        .pipe(
          Effect.map((page) => ({
            listed: page.items.map(({ value, meta }) => ({
              taskId: value.taskId,
              priority: value.priority,
              _v: meta._v,
            })),
          })),
          Effect.provide(db),
        ),
    verify: ({ listed }) =>
      Effect.gen(function* () {
        yield* check('all three are listed', listed.length === 3);
        yield* check(
          'every listed task is v2',
          listed.every(({ _v }) => _v === 'v2'),
        );
        yield* check(
          'old tasks got the default and the new one kept its own',
          listed.map(({ priority }) => priority).join() === 'low,low,high',
        );
      }),
  });
});

describe('a reindex never overwrites a newer write', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
    status: Schema.Literals(['open', 'done']),
  }).build();

  const lastRelease = StdTable.define('board')
    .primary('pk', 'sk')
    .gsi('GSI1', 'GSI1PK', 'GSI1SK')
    .build();
  const oldTask = lastRelease
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const LastRelease = StdTable.make(lastRelease, { tasks: oldTask });
  const table = StdTable.define('board')
    .primary('pk', 'sk')
    .gsi('GSI1', 'GSI1PK', 'GSI1SK')
    .build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .index('GSI1', 'byStatus', { pk: ['status'], sk: ['title'] })
    .build();
  const App = StdTable.make(table, { tasks: task });

  const key = { boardId: 'work', taskId: 't1' };

  promise({
    title:
      'A reindex never overwrites a write that landed after it was prepared',
    description:
      'reindex only writes if the row still carries the update stamp drift read. A real write in between wins.',
    prepare: Effect.gen(function* () {
      const db = Memory.layer(App);
      yield* LastRelease.entities.tasks
        .insert({ ...key, title: 'Plan', status: 'open' })
        .pipe(Effect.provide(db));
      const [stored] = yield* Stream.runCollect(StdTable.scan(App)).pipe(
        Effect.provide(db),
      );
      const { drifted, currentForm } = yield* StdTable.drift(App, stored!).pipe(
        Effect.provide(db),
      );
      yield* check('the row needs reindexing', drifted);
      return { db, currentForm };
    }),
    act: ({ db, currentForm }) =>
      Effect.gen(function* () {
        const finished = yield* App.entities.tasks.getAndUpdate(key, {
          status: 'done',
        });
        const reindex = yield* StdTable.reindex(App, currentForm).pipe(
          Effect.match({
            onFailure: (error) => error.reason._tag,
            onSuccess: () => 'written',
          }),
        );
        const stored = yield* App.entities.tasks.get(key);
        const [row] = yield* Stream.runCollect(StdTable.scan(App));
        const { drifted } = yield* StdTable.drift(App, row!);
        return { reindex, finished, stored, driftedAfter: drifted };
      }).pipe(Effect.provide(db)),
    verify: ({ reindex, finished, stored, driftedAfter }) =>
      Effect.gen(function* () {
        yield* check(
          'the stale reindex fails as ReindexConflict',
          reindex === 'ReindexConflict',
        );
        yield* check(
          'the real write survives',
          stored?.value.status === 'done' &&
            stored.meta._u === finished.meta._u,
        );
        yield* check(
          'the real write already placed the row in the new index',
          !driftedAfter,
        );
      }),
  });
});

describe('a row that breaks its version fails loudly', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  }).build();
  const ForeignTask = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.Finite,
  }).build();

  const anotherTool = StdTable.define('board').primary('pk', 'sk').build();
  const foreignTask = anotherTool
    .entity(ForeignTask)
    .primary({ pk: ['boardId'] })
    .build();
  const AnotherTool = StdTable.make(anotherTool, { tasks: foreignTask });
  const table = StdTable.define('board').primary('pk', 'sk').build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const App = StdTable.make(table, { tasks: task });

  promise({
    title:
      'A row that does not match its version fails to read instead of being guessed at',
    description:
      'The bad row fails with DecodeFailed where it is read. Its neighbours still read by key; a list that passes through it fails.',
    prepare: Effect.gen(function* () {
      const db = Memory.layer(App);
      yield* AnotherTool.entities.tasks
        .insert({ taskId: 't1', boardId: 'work', title: 7 })
        .pipe(Effect.provide(db));
      const neighbour = yield* App.entities.tasks
        .insert({ taskId: 't2', boardId: 'work', title: 'Review' })
        .pipe(Effect.provide(db));
      yield* check(
        'a bad row and a good row share the board',
        neighbour.value.title === 'Review',
      );
      return { db };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const outcome = <A, R>(
          read: Effect.Effect<
            A,
            { readonly reason: { readonly _tag: string } },
            R
          >,
        ) =>
          read.pipe(
            Effect.match({
              onFailure: (error) => error.reason._tag,
              onSuccess: () => 'read',
            }),
          );
        const badRow = yield* outcome(
          App.entities.tasks.get({ boardId: 'work', taskId: 't1' }),
        );
        const neighbour = yield* outcome(
          App.entities.tasks.get({ boardId: 'work', taskId: 't2' }),
        );
        const listing = yield* outcome(
          App.entities.tasks.query('primary', {
            pk: { boardId: 'work' },
            '>=': null,
          }),
        );
        return { badRow, neighbour, listing };
      }).pipe(Effect.provide(db)),
    verify: ({ badRow, neighbour, listing }) =>
      Effect.gen(function* () {
        yield* check(
          'the bad row fails as DecodeFailed',
          badRow === 'DecodeFailed',
        );
        yield* check('the neighbour reads by key', neighbour === 'read');
        yield* check(
          'a list through the bad row fails rather than skipping it',
          listing === 'DecodeFailed',
        );
      }),
  });
});

describe('a v1 task reads at v3 without touching storage', () => {
  const TaskV1 = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
    colour: Schema.String,
  }).build();
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
    colour: Schema.String,
  })
    .evolve('v2', { priority: Schema.Literals(['low', 'high']) }, (v1) => ({
      ...v1,
      priority: 'low' as const,
    }))
    .evolve(
      'v3',
      { colour: null, color: Schema.String },
      ({ colour, ...v2 }) => ({
        ...v2,
        color: colour,
      }),
    )
    .build();

  const release1 = StdTable.define('board').primary('pk', 'sk').build();
  const oldTask = release1
    .entity(TaskV1)
    .primary({ pk: ['boardId'] })
    .build();
  const Release1 = StdTable.make(release1, { tasks: oldTask });
  const table = StdTable.define('board').primary('pk', 'sk').build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const App = StdTable.make(table, { tasks: task });

  const key = { boardId: 'work', taskId: 't1' };

  promise({
    title:
      'A task saved at version 1 reads as version 3, and the stored row is left as it was',
    prepare: Effect.gen(function* () {
      const db = Memory.layer(App);
      const written = yield* Release1.entities.tasks
        .insert({ ...key, title: 'Plan', colour: 'blue' })
        .pipe(Effect.provide(db));
      const [stored] = yield* Stream.runCollect(StdTable.scan(App)).pipe(
        Effect.provide(db),
      );
      yield* check('release 1 stored the row at v1', stored?.data._v === 'v1');
      return { db, written, storedBefore: stored };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const read = yield* App.entities.tasks.get(key);
        const [storedAfter] = yield* Stream.runCollect(StdTable.scan(App));
        return { read, storedAfter };
      }).pipe(Effect.provide(db)),
    verify: ({ read, storedAfter }, { written }) =>
      Effect.gen(function* () {
        yield* check(
          'the value is the v3 shape with every migration applied',
          read?.value.priority === 'low' &&
            read.value.color === 'blue' &&
            !('colour' in read.value),
        );
        yield* check('the entity reports v3', read?.meta._v === 'v3');
        yield* check(
          'the update stamp is the one release 1 wrote',
          read?.meta._u === written.meta._u,
        );
        yield* check(
          'a read never rewrites storage: the row is still v1',
          storedAfter?.data._v === 'v1',
        );
      }),
  });
});

describe('an old release knows a row is too new', () => {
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

  const newRelease = StdTable.define('board').primary('pk', 'sk').build();
  const newTask = newRelease
    .entity(TaskV2)
    .primary({ pk: ['boardId'] })
    .build();
  const NewRelease = StdTable.make(newRelease, { tasks: newTask });
  const oldRelease = StdTable.define('board').primary('pk', 'sk').build();
  const oldTask = oldRelease
    .entity(TaskV1)
    .primary({ pk: ['boardId'] })
    .build();
  const OldRelease = StdTable.make(oldRelease, { tasks: oldTask });

  promise({
    title: 'An older release knows when a row is too new for it',
    description:
      'The read fails, and the failure carries OutdatedVersion, so the old release can tell "upgrade me" from "bad data".',
    prepare: Effect.gen(function* () {
      const db = Memory.layer(OldRelease);
      const written = yield* NewRelease.entities.tasks
        .insert({
          taskId: 't1',
          boardId: 'work',
          title: 'Plan',
          priority: 'high',
        })
        .pipe(Effect.provide(db));
      yield* check('the new release stored v2', written.meta._v === 'v2');
      return { db };
    }),
    act: ({ db }) =>
      OldRelease.entities.tasks.get({ boardId: 'work', taskId: 't1' }).pipe(
        Effect.provide(db),
        Effect.match({
          onFailure: (error) => {
            const outdated = findOutdatedVersion(error);
            return {
              reason: error.reason._tag,
              outdated:
                outdated === undefined
                  ? null
                  : {
                      version: outdated.version,
                      latestVersion: outdated.latestVersion,
                    },
            };
          },
          onSuccess: () => ({ reason: 'read', outdated: null }),
        }),
      ),
    verify: ({ reason, outdated }) =>
      Effect.gen(function* () {
        yield* check('the read fails', reason === 'DecodeFailed');
        yield* check(
          'the failure is recognisable as OutdatedVersion v2 > v1',
          outdated?.version === 'v2' && outdated.latestVersion === 'v1',
        );
      }),
  });
});

describe('an old row in sqlite reads in the new shape', () => {
  const TaskV1 = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
    dueAt: Schema.NullOr(Schema.String),
  }).build();
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
    dueAt: Schema.NullOr(Schema.String),
  })
    .evolve(
      'v2',
      { dueAt: null, due: Schema.NullOr(Schema.DateFromString) },
      ({ dueAt, ...v1 }) => ({
        ...v1,
        due: dueAt === null ? null : new Date(dueAt),
      }),
    )
    .build();

  const lastRelease = StdTable.define('board').primary('pk', 'sk').build();
  const oldTask = lastRelease
    .entity(TaskV1)
    .primary({ pk: ['boardId'] })
    .build();
  const LastRelease = StdTable.make(lastRelease, { tasks: oldTask });
  const table = StdTable.define('board').primary('pk', 'sk').build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const App = StdTable.make(table, { tasks: task });

  const key = { boardId: 'work', taskId: 't1' };

  promise({
    title:
      'An old row in SQLite reads in the new shape and is saved back in it',
    description:
      'The same migration on a real database: node:sqlite through the shipped driver.',
    prepare: Effect.gen(function* () {
      const database = NodeSQLite.database({ path: ':memory:' });
      yield* Effect.addFinalizer(() => Effect.sync(() => database.close?.()));
      yield* SQLite.setup(Migrations.make(App), {
        database,
        tableName: 'board',
        mode: 'persistent',
      });
      const db = SQLite.layer(App, { database, tableName: 'board' });
      const lastReleaseDb = SQLite.layer(LastRelease, {
        database,
        tableName: 'board',
      });
      yield* LastRelease.entities.tasks
        .insert({ ...key, title: 'Ship', dueAt: '2026-09-01T09:00:00.000Z' })
        .pipe(Effect.provide(lastReleaseDb));
      const [stored] = yield* Stream.runCollect(StdTable.scan(App)).pipe(
        Effect.provide(db),
      );
      yield* check(
        'the SQLite row is v1 with the old field',
        stored?.data._v === 'v1' && 'dueAt' in stored.data,
      );
      return { db, storedBefore: stored };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const read = yield* App.entities.tasks.get(key);
        const written = yield* App.entities.tasks.getAndUpdate(key, {
          title: 'Ship it',
        });
        const [storedAfter] = yield* Stream.runCollect(StdTable.scan(App));
        return { read, written, storedAfter };
      }).pipe(Effect.provide(db)),
    verify: ({ read, storedAfter }) =>
      Effect.gen(function* () {
        yield* check(
          'the old string became a Date in the v2 value',
          read?.value.due instanceof Date &&
            read.value.due.toISOString() === '2026-09-01T09:00:00.000Z',
        );
        yield* check(
          'the row is stored at v2, the date as its ISO string',
          storedAfter?.data._v === 'v2' &&
            storedAfter.data.due === '2026-09-01T09:00:00.000Z' &&
            !('dueAt' in storedAfter.data),
        );
      }),
  });
});

describe('an old version alone is not drift', () => {
  const TaskV1 = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  }).build();
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  })
    .evolve('v2', { priority: Schema.Literals(['low', 'high']) }, (v1) => ({
      ...v1,
      priority: 'low' as const,
    }))
    .build();

  const lastRelease = StdTable.define('board').primary('pk', 'sk').build();
  const oldTask = lastRelease
    .entity(TaskV1)
    .primary({ pk: ['boardId'] })
    .build();
  const LastRelease = StdTable.make(lastRelease, { tasks: oldTask });
  const table = StdTable.define('board').primary('pk', 'sk').build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const App = StdTable.make(table, { tasks: task });

  promise({
    title:
      'A row that is only on an old version is not drift, and reindex can still upgrade it',
    description:
      'Read migration already heals a version-only difference, so drift does not flag it. A reindex of its current form persists v2 under the same stamp.',
    prepare: Effect.gen(function* () {
      const db = Memory.layer(App);
      const written = yield* LastRelease.entities.tasks
        .insert({ taskId: 't1', boardId: 'work', title: 'Plan' })
        .pipe(Effect.provide(db));
      const [stored] = yield* Stream.runCollect(StdTable.scan(App)).pipe(
        Effect.provide(db),
      );
      yield* check('the row is stored at v1', stored?.data._v === 'v1');
      return { db, written, stored: stored! };
    }),
    act: ({ db, stored }) =>
      Effect.gen(function* () {
        const checked = yield* StdTable.drift(App, stored);
        yield* StdTable.reindex(App, checked.currentForm);
        const [after] = yield* Stream.runCollect(StdTable.scan(App));
        return {
          drifted: checked.drifted,
          currentForm: checked.currentForm,
          after: after!,
        };
      }).pipe(Effect.provide(db)),
    verify: ({ drifted, after }, { written }) =>
      Effect.gen(function* () {
        yield* check('drift does not flag a version-only difference', !drifted);
        yield* check(
          'the reindexed row is stored at v2',
          after.data._v === 'v2' && after.data.priority === 'low',
        );
        yield* check(
          'under the same update stamp',
          after.meta._u === written.meta._u,
        );
      }),
  });
});

describe('reindexing puts old rows into a new index', () => {
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
    status: Schema.Literals(['open', 'done']),
  }).build();

  const lastRelease = StdTable.define('board')
    .primary('pk', 'sk')
    .gsi('GSI1', 'GSI1PK', 'GSI1SK')
    .build();
  const oldTask = lastRelease
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const LastRelease = StdTable.make(lastRelease, { tasks: oldTask });
  const table = StdTable.define('board')
    .primary('pk', 'sk')
    .gsi('GSI1', 'GSI1PK', 'GSI1SK')
    .build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .index('GSI1', 'byStatus', { pk: ['status'], sk: ['title'] })
    .build();
  const App = StdTable.make(table, { tasks: task });

  const openTasks = App.entities.tasks.query('byStatus', {
    pk: { status: 'open' },
    '>=': null,
  });

  promise({
    title:
      'A task stored before a new index existed is found by it once reindexed',
    description:
      'drift spots the missing index keys; reindex writes them under the same update stamp and announces nothing.',
    prepare: Effect.gen(function* () {
      const db = Memory.layer(App);
      const written = yield* LastRelease.entities.tasks
        .insert({
          taskId: 't1',
          boardId: 'work',
          title: 'Plan',
          status: 'open',
        })
        .pipe(Effect.provide(db));
      const before = yield* openTasks.pipe(Effect.provide(db));
      yield* check(
        'the new index cannot see the old task',
        before.items.length === 0,
      );
      return { db, written };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const listening = yield* Effect.forkChild(
          Stream.runCollect(App.subscribe().pipe(Stream.take(1))),
          { startImmediately: true },
        );
        const [stored] = yield* Stream.runCollect(StdTable.scan(App));
        const checked = yield* StdTable.drift(App, stored!);
        yield* StdTable.reindex(App, checked.currentForm);
        const [repaired] = yield* Stream.runCollect(StdTable.scan(App));
        const rechecked = yield* StdTable.drift(App, repaired!);
        const after = yield* openTasks;
        const finished = yield* App.entities.tasks.getAndUpdate(
          { boardId: 'work', taskId: 't1' },
          { status: 'done' },
        );
        const [firstNotice] = yield* Fiber.join(listening);
        return {
          drifted: checked.drifted,
          keysBefore: stored!.keys,
          keysAfter: repaired!.keys,
          driftedAfter: rechecked.drifted,
          found: after.items.map(({ value }) => value.taskId),
          stampAfterRepair: repaired!.meta._u,
          firstNoticeStamp: firstNotice?.meta._u ?? null,
          realWriteStamp: finished.meta._u,
        };
      }).pipe(Effect.provide(db), Effect.provide(defaultBroadcaster)),
    verify: (output, { written }) =>
      Effect.gen(function* () {
        yield* check('drift reported the old row', output.drifted);
        yield* check(
          'after reindex the new index finds it',
          output.found.join() === 't1',
        );
        yield* check('a second check reports it clean', !output.driftedAfter);
        yield* check(
          'the repair kept the update stamp',
          output.stampAfterRepair === written.meta._u,
        );
        yield* check(
          'the repair announced nothing',
          output.firstNoticeStamp === output.realWriteStamp,
        );
      }),
  });
});

describe('the next save upgrades an old task', () => {
  const TaskV1 = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  }).build();
  const Task = EntityESchema.make('Task', 'taskId', {
    boardId: Schema.String,
    title: Schema.String,
  })
    .evolve('v2', { priority: Schema.Literals(['low', 'high']) }, (v1) => ({
      ...v1,
      priority: 'low' as const,
    }))
    .build();

  const lastRelease = StdTable.define('board').primary('pk', 'sk').build();
  const oldTask = lastRelease
    .entity(TaskV1)
    .primary({ pk: ['boardId'] })
    .build();
  const LastRelease = StdTable.make(lastRelease, { tasks: oldTask });
  const table = StdTable.define('board').primary('pk', 'sk').build();
  const task = table
    .entity(Task)
    .primary({ pk: ['boardId'] })
    .build();
  const App = StdTable.make(table, { tasks: task });

  const key = { boardId: 'work', taskId: 't1' };

  promise({
    title: 'The next save to an old task stores it at the latest version',
    description:
      'An update merges into the migrated value and writes the whole row back in the latest encoded form.',
    prepare: Effect.gen(function* () {
      const db = Memory.layer(App);
      yield* LastRelease.entities.tasks
        .insert({ ...key, title: 'Plan' })
        .pipe(Effect.provide(db));
      const [stored] = yield* Stream.runCollect(StdTable.scan(App)).pipe(
        Effect.provide(db),
      );
      yield* check('the row is stored at v1', stored?.data._v === 'v1');
      return { db, storedBefore: stored };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const updated = yield* App.entities.tasks.getAndUpdate(key, {
          title: 'Plan it',
        });
        const [storedAfter] = yield* Stream.runCollect(StdTable.scan(App));
        return { updated, storedAfter };
      }).pipe(Effect.provide(db)),
    verify: ({ updated, storedAfter }) =>
      Effect.gen(function* () {
        yield* check(
          'the update kept the migrated field',
          updated.value.title === 'Plan it' && updated.value.priority === 'low',
        );
        yield* check(
          'the stored row is now v2 with every v2 field',
          storedAfter?.data._v === 'v2' &&
            storedAfter.data.priority === 'low' &&
            storedAfter.data.title === 'Plan it',
        );
      }),
  });
});
