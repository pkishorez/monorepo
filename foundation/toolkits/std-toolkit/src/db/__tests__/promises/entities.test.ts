import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { ESchema, EntityESchema } from '@kestack/std-toolkit/eschema';
import { Effect, Fiber, Schema, Stream } from 'effect';
import { describe } from 'vitest';
import { budget, check, promise } from '../../../core/__tests__/promise.ts';

describe('a deleted task can be restored', () => {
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

  const key = { boardId: 'work', taskId: 't1' };

  promise({
    title: 'A deleted task stays readable as a tombstone until it is restored',
    description:
      'Deletion is sync data: get and query return tombstones unless asked to exclude them, and restore brings the task back.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const live = yield* App.entities.tasks
        .insert({ ...key, title: 'Write the plan' })
        .pipe(Effect.provide(db.layer));
      yield* check('the task starts live', live.meta._d === false);
      return { db, live };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const deleted = yield* App.entities.tasks.delete(key);
        const tombstone = yield* App.entities.tasks.get(key);
        const hidden = yield* App.entities.tasks.get(key, {
          excludeDeleted: true,
        });
        const listed = yield* App.entities.tasks.query('primary', {
          pk: { boardId: 'work' },
          '>=': null,
        });
        const listedLive = yield* App.entities.tasks.query(
          'primary',
          { pk: { boardId: 'work' }, '>=': null },
          { excludeDeleted: true },
        );
        const restored = yield* App.entities.tasks.restore(key);
        return {
          deleted,
          tombstone,
          hidden,
          listed: listed.items.length,
          listedLive: listedLive.items.length,
          restored,
        };
      }).pipe(Effect.provide(db.layer)),
    verify: (output) =>
      Effect.gen(function* () {
        yield* check(
          'delete returns the tombstone',
          output.deleted.meta._d === true,
        );
        yield* check(
          'get returns the tombstone with its value',
          output.tombstone?.meta._d === true &&
            output.tombstone.value.title === 'Write the plan',
        );
        yield* check(
          'excludeDeleted hides it from get',
          output.hidden === null,
        );
        yield* check(
          'query lists it by default and hides it with excludeDeleted',
          output.listed === 1 && output.listedLive === 0,
        );
        yield* check(
          'restore brings the same task back live',
          output.restored.meta._d === false &&
            output.restored.value.title === 'Write the plan',
        );
      }),
  });
});

describe('a hard delete is for good', () => {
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

  const key = { boardId: 'work', taskId: 't1' };

  promise({
    title: 'A hard delete removes the task for good',
    description:
      'Unlike delete, danger.hardDelete leaves no tombstone, needs the explicit confirmation, and cannot be restored.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const stored = yield* App.entities.tasks
        .insert({ ...key, title: 'Write the plan' })
        .pipe(Effect.provide(db.layer));
      yield* check('the task exists', stored.meta._d === false);
      return { db, stored };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const removed = yield* App.entities.tasks.danger.hardDelete(
          key,
          'I KNOW WHAT I AM DOING',
        );
        const after = yield* App.entities.tasks.get(key);
        const restore = yield* App.entities.tasks.restore(key).pipe(
          Effect.match({
            onFailure: (error) => error.reason._tag,
            onSuccess: () => 'restored',
          }),
        );
        return { removed, after, restore };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ after, restore }) =>
      Effect.gen(function* () {
        yield* check(
          'nothing is left to read, not even a tombstone',
          after === null,
        );
        yield* check(
          'restore has nothing to bring back',
          restore === 'NoItemToUpdate',
        );
      }),
  });
});

describe('a refused check leaves the task alone', () => {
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

  const key = { boardId: 'work', taskId: 't1' };

  promise({
    title: 'An update whose check refuses the current value writes nothing',
    description:
      'A `check` judges the value read at write time; a refusal fails with CheckRefused and the stored task keeps its update stamp.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const done = yield* App.entities.tasks
        .insert({ ...key, title: 'Write the plan', status: 'done' })
        .pipe(Effect.provide(db.layer));
      yield* check('the task is already done', done.value.status === 'done');
      return { db, done };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const reason = yield* App.entities.tasks
          .getAndUpdate(
            key,
            { title: 'Renamed' },
            { check: (current) => current.status === 'open' },
          )
          .pipe(
            Effect.match({
              onFailure: (error) => error.reason._tag,
              onSuccess: () => 'written',
            }),
          );
        const stored = yield* App.entities.tasks.get(key);
        return { reason, stored };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ reason, stored }, { done }) =>
      Effect.gen(function* () {
        yield* check(
          'the update fails as CheckRefused',
          reason === 'CheckRefused',
        );
        yield* check(
          'the stored task is unchanged',
          stored?.value.title === 'Write the plan' &&
            stored.meta._u === done.meta._u,
        );
      }),
  });
});

describe('a task cannot move to another key', () => {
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

  const key = { boardId: 'work', taskId: 't1' };

  promise({
    title: 'An update that would move a task to another key is refused',
    description:
      'Fields in the key are immutable. Moving a task is a delete plus an insert, usually in one transact.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const stored = yield* App.entities.tasks
        .insert({ ...key, title: 'Write the plan' })
        .pipe(Effect.provide(db.layer));
      yield* check(
        'the task lives on the work board',
        stored.value.boardId === 'work',
      );
      return { db, stored };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const reason = yield* App.entities.tasks
          .getAndUpdate(key, { boardId: 'home' })
          .pipe(
            Effect.match({
              onFailure: (error) => error.reason,
              onSuccess: () => null,
            }),
          );
        const onWork = yield* App.entities.tasks.get(key);
        const onHome = yield* App.entities.tasks.get({
          boardId: 'home',
          taskId: 't1',
        });
        return { reason, onWork, onHome };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ reason, onWork, onHome }) =>
      Effect.gen(function* () {
        yield* check(
          'the update fails as PrimaryKeyUpdateNotSupported',
          reason?._tag === 'PrimaryKeyUpdateNotSupported',
        );
        yield* check(
          'the task is still on work and nothing appeared on home',
          onWork?.value.boardId === 'work' && onHome === null,
        );
      }),
  });
});

describe('an update changes only what it names', () => {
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

  const key = { boardId: 'work', taskId: 't1' };

  promise({
    title:
      'An update changes only the fields it names and moves the update stamp',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const before = yield* App.entities.tasks
        .insert({ ...key, title: 'Write the plan', status: 'open' })
        .pipe(Effect.provide(db.layer));
      yield* check('the task starts open', before.value.status === 'open');
      return { db, before };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const updated = yield* App.entities.tasks.getAndUpdate(key, {
          status: 'done',
        });
        const renamed = yield* App.entities.tasks.getAndUpdate(
          key,
          (current) => ({
            title: `${current.title} (v2)`,
          }),
        );
        const stored = yield* App.entities.tasks.get(key);
        return { updated, renamed, stored };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ updated, stored }, { before }) =>
      Effect.gen(function* () {
        yield* check(
          'the partial changed status and kept the title',
          updated.value.status === 'done' &&
            updated.value.title === 'Write the plan',
        );
        yield* check(
          'a callback update read the current value',
          stored?.value.title === 'Write the plan (v2)' &&
            stored.value.status === 'done',
        );
        yield* check(
          'every write moved the update stamp forward',
          before.meta._u < updated.meta._u &&
            updated.meta._u < (stored?.meta._u ?? ''),
        );
        yield* budget('StdTable.getAndUpdate', '50 millis');
      }),
  });
});

describe('inserting twice keeps the first', () => {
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
      'Inserting a task that already exists is refused and the first one survives',
    description: 'An insert never overwrites; changing a task is an update.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const first = yield* App.entities.tasks
        .insert({ taskId: 't1', boardId: 'work', title: 'Write the plan' })
        .pipe(Effect.provide(db.layer));
      yield* check(
        'the first task is stored',
        first.value.title === 'Write the plan',
      );
      return { db, first };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const reason = yield* App.entities.tasks
          .insert({ taskId: 't1', boardId: 'work', title: 'Overwritten' })
          .pipe(
            Effect.match({
              onFailure: (error) => error.reason._tag,
              onSuccess: () => 'inserted',
            }),
          );
        const stored = yield* App.entities.tasks.get({
          boardId: 'work',
          taskId: 't1',
        });
        return { reason, stored };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ reason, stored }, { first }) =>
      Effect.gen(function* () {
        yield* check(
          'the second insert fails as ItemAlreadyExists',
          reason === 'ItemAlreadyExists',
        );
        yield* check(
          'the stored task is the first one, untouched',
          stored?.value.title === 'Write the plan' &&
            stored.meta._u === first.meta._u,
        );
      }),
  });
});

describe('subscribers hear every saved change', () => {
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
      'A subscriber hears every saved change on its board, and nothing that was refused',
    description:
      'With a Broadcaster provided, `subscribe({ boardId })` yields one Change Notice per committed write on that board.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const existing = yield* App.entities.tasks
        .insert({ taskId: 't1', boardId: 'work', title: 'Plan' })
        .pipe(Effect.provide(db.layer));
      yield* check(
        'one task exists before anyone listens',
        existing.meta._d === false,
      );
      return { db, existing };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const listening = yield* Effect.forkChild(
          Stream.runCollect(
            App.entities.tasks
              .subscribe({ boardId: 'work' })
              .pipe(Stream.take(3)),
          ),
          { startImmediately: true },
        );
        yield* App.entities.tasks.insert({
          taskId: 't2',
          boardId: 'work',
          title: 'Review',
        });
        yield* App.entities.tasks.insert({
          taskId: 't3',
          boardId: 'home',
          title: 'Cook',
        });
        yield* App.entities.tasks
          .insert({ taskId: 't1', boardId: 'work', title: 'Again' })
          .pipe(Effect.ignore);
        yield* App.entities.tasks.getAndUpdate(
          { boardId: 'work', taskId: 't1' },
          { title: 'Plan it' },
        );
        yield* App.entities.tasks.delete({ boardId: 'work', taskId: 't2' });
        const notices = yield* Fiber.join(listening);
        return {
          notices: notices.map(({ value, meta }) => ({
            taskId: value.taskId,
            title: value.title,
            deleted: meta._d,
          })),
        };
      }).pipe(Effect.provide(db.layer), Effect.provide(defaultBroadcaster)),
    verify: ({ notices }) =>
      Effect.gen(function* () {
        yield* check(
          'the three committed writes on work were heard in order',
          notices.map(({ taskId, title }) => `${taskId}:${title}`).join() ===
            't2:Review,t1:Plan it,t2:Review',
        );
        yield* check(
          'the delete arrives as a tombstone',
          notices[2]?.deleted === true,
        );
      }),
  });
});

describe('a batch on stale settings does not commit', () => {
  const Settings = ESchema.make('Settings', {
    theme: Schema.Literals(['light', 'dark']),
  }).build();
  const Counter = ESchema.make('Counter', {
    saves: Schema.Finite,
  }).build();

  const table = StdTable.define('app').primary('pk', 'sk').build();
  const settings = table.singleEntity(Settings).default({ theme: 'light' });
  const counter = table.singleEntity(Counter).default({ saves: 0 });
  const App = StdTable.make(table, { settings, counter });

  promise({
    title: 'A batch guarded by settings someone else changed does not commit',
    description:
      '`tx.unchanged` asserts the record still has the stamp that was read; if another write landed, the whole batch fails as stale.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const counted = yield* App.entities.counter
        .set({ saves: 0 })
        .pipe(Effect.provide(db.layer));
      const seen = yield* App.entities.settings
        .set({ theme: 'dark' })
        .pipe(Effect.provide(db.layer));
      const theirs = yield* App.entities.settings
        .set({ theme: 'light' })
        .pipe(Effect.provide(db.layer));
      yield* check(
        'the settings moved after our read',
        theirs.meta._u > seen.meta._u,
      );
      return { db, seen, counted };
    }),
    act: ({ db, seen }) =>
      Effect.gen(function* () {
        const guard = yield* App.entities.settings.tx.unchanged(seen);
        const bump = yield* App.entities.counter.tx.update((current) => ({
          saves: current.saves + 1,
        }));
        const failure = yield* App.transact([guard, bump]).pipe(
          Effect.match({
            onFailure: (error) =>
              error.reason._tag === 'TransactFailed'
                ? error.reason.operations.map(({ status }) => status)
                : [error.reason._tag],
            onSuccess: () => null,
          }),
        );
        const count = yield* App.entities.counter.get();
        return { statuses: failure, count };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ statuses, count }, { counted }) =>
      Effect.gen(function* () {
        yield* check('the batch failed', statuses !== null);
        yield* check('the guard reports stale', statuses?.[0] === 'stale');
        yield* check(
          'the counter was not written',
          count.meta._u === counted.meta._u && count.value.saves === 0,
        );
      }),
  });
});

describe('an unsaved record reads as its default', () => {
  const Settings = ESchema.make('Settings', {
    theme: Schema.Literals(['light', 'dark']),
    weekStartsOn: Schema.Literals(['monday', 'sunday']),
  }).build();

  const table = StdTable.define('app').primary('pk', 'sk').build();
  const settings = table
    .singleEntity(Settings)
    .default({ theme: 'light', weekStartsOn: 'monday' });
  const App = StdTable.make(table, { settings });

  promise({
    title: 'A single entity that was never saved reads as its default',
    description:
      'There is nothing to create first: get returns the default with an empty update stamp, and writes nothing.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const rows = yield* Stream.runCollect(StdTable.scan(App)).pipe(
        Effect.provide(db.layer),
      );
      yield* check('the table holds no rows', rows.length === 0);
      return { db, rows: rows.length };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const read = yield* App.entities.settings.get();
        const rows = yield* Stream.runCollect(StdTable.scan(App));
        return { read, rowsAfterRead: rows.length };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ read, rowsAfterRead }) =>
      Effect.gen(function* () {
        yield* check(
          'the value is the default',
          read.value.theme === 'light' && read.value.weekStartsOn === 'monday',
        );
        yield* check('the update stamp is empty', read.meta._u === '');
        yield* check('reading wrote nothing', rowsAfterRead === 0);
      }),
  });
});

describe('an update merges into the current record', () => {
  const Settings = ESchema.make('Settings', {
    theme: Schema.Literals(['light', 'dark']),
    weekStartsOn: Schema.Literals(['monday', 'sunday']),
  }).build();

  const table = StdTable.define('app').primary('pk', 'sk').build();
  const settings = table
    .singleEntity(Settings)
    .default({ theme: 'light', weekStartsOn: 'monday' });
  const App = StdTable.make(table, { settings });

  promise({
    title: 'Updating a never-saved record merges into its default and saves it',
    description:
      'getAndUpdate reads the current value (the default when nothing is stored), merges the partial, and writes the result.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const before = yield* App.entities.settings
        .get()
        .pipe(Effect.provide(db.layer));
      yield* check('nothing is stored yet', before.meta._u === '');
      return { db, before };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const fromDefault = yield* App.entities.settings.getAndUpdate({
          theme: 'dark',
        });
        const fromStored = yield* App.entities.settings.getAndUpdate(
          (current) => ({
            weekStartsOn: current.theme === 'dark' ? 'sunday' : 'monday',
          }),
        );
        return { fromDefault, fromStored };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ fromDefault, fromStored }) =>
      Effect.gen(function* () {
        yield* check(
          'the first update kept the default for the field it did not name',
          fromDefault.value.theme === 'dark' &&
            fromDefault.value.weekStartsOn === 'monday',
        );
        yield* check('the first update was saved', fromDefault.meta._u !== '');
        yield* check(
          'the callback saw the stored value',
          fromStored.value.theme === 'dark' &&
            fromStored.value.weekStartsOn === 'sunday',
        );
      }),
  });
});

describe('old settings read in the new shape', () => {
  const SettingsV1 = ESchema.make('Settings', {
    theme: Schema.Literals(['light', 'dark']),
  }).build();
  const Settings = ESchema.make('Settings', {
    theme: Schema.Literals(['light', 'dark']),
  })
    .evolve('v2', { fontSize: Schema.Finite }, (v1) => ({
      ...v1,
      fontSize: 14,
    }))
    .build();

  const lastRelease = StdTable.define('app').primary('pk', 'sk').build();
  const oldSettings = lastRelease
    .singleEntity(SettingsV1)
    .default({ theme: 'light' });
  const LastRelease = StdTable.make(lastRelease, { settings: oldSettings });
  const table = StdTable.define('app').primary('pk', 'sk').build();
  const settings = table
    .singleEntity(Settings)
    .default({ theme: 'light', fontSize: 16 });
  const App = StdTable.make(table, { settings });

  promise({
    title:
      'Settings saved by the last release read in the new shape, not as the default',
    description:
      'A stored v1 record is migrated on read; the new default only applies when nothing is stored.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const saved = yield* LastRelease.entities.settings
        .set({ theme: 'dark' })
        .pipe(Effect.provide(db.layer));
      yield* check(
        'the last release stored v1 settings',
        saved.meta._v === 'v1',
      );
      return { db, saved };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const read = yield* App.entities.settings.get();
        const updated = yield* App.entities.settings.getAndUpdate({
          fontSize: 18,
        });
        return { read, updated };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ read, updated }, { saved }) =>
      Effect.gen(function* () {
        yield* check(
          'the stored theme survives and the migration fills the font size',
          read.value.theme === 'dark' && read.value.fontSize === 14,
        );
        yield* check(
          'the read is the stored record at v2, not the default',
          read.meta._v === 'v2' && read.meta._u === saved.meta._u,
        );
        yield* check(
          'the next write stores v2',
          updated.meta._v === 'v2' &&
            updated.value.fontSize === 18 &&
            updated.value.theme === 'dark',
        );
      }),
  });
});

describe('put saves the whole record', () => {
  const Settings = ESchema.make('Settings', {
    theme: Schema.Literals(['light', 'dark']),
    weekStartsOn: Schema.Literals(['monday', 'sunday']),
  }).build();

  const table = StdTable.define('app').primary('pk', 'sk').build();
  const settings = table
    .singleEntity(Settings)
    .default({ theme: 'light', weekStartsOn: 'monday' });
  const App = StdTable.make(table, { settings });

  promise({
    title: 'Set saves the whole record and get reads it back',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const before = yield* App.entities.settings
        .get()
        .pipe(Effect.provide(db.layer));
      yield* check('settings start at the default', before.meta._u === '');
      return { db, before };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const first = yield* App.entities.settings.set({
          theme: 'dark',
          weekStartsOn: 'sunday',
        });
        const second = yield* App.entities.settings.set({
          theme: 'light',
          weekStartsOn: 'sunday',
        });
        const read = yield* App.entities.settings.get();
        return { first, second, read };
      }).pipe(Effect.provide(db.layer)),
    verify: ({ first, second, read }) =>
      Effect.gen(function* () {
        yield* check(
          'the first set is stored with a real stamp',
          first.meta._u !== '',
        );
        yield* check(
          'get returns the last set, value and stamp',
          read.value.theme === 'light' &&
            read.value.weekStartsOn === 'sunday' &&
            read.meta._u === second.meta._u,
        );
        yield* check(
          'each set moves the stamp forward',
          first.meta._u < second.meta._u,
        );
        yield* budget('StdTable.set', '50 millis');
      }),
  });
});

describe('reset saves the default', () => {
  const Settings = ESchema.make('Settings', {
    theme: Schema.Literals(['light', 'dark']),
  }).build();

  const table = StdTable.define('app').primary('pk', 'sk').build();
  const settings = table.singleEntity(Settings).default({ theme: 'light' });
  const App = StdTable.make(table, { settings });

  promise({
    title: 'Reset saves the default as a real record that subscribers hear',
    description:
      'A single entity is never deleted. Reset stores the default with a new update stamp, so get and the change notice agree.',
    prepare: Effect.gen(function* () {
      const db = Memory.bind(App);
      const changed = yield* App.entities.settings
        .set({ theme: 'dark' })
        .pipe(Effect.provide(db.layer));
      yield* check(
        'settings were changed from the default',
        changed.value.theme === 'dark',
      );
      return { db, changed };
    }),
    act: ({ db }) =>
      Effect.gen(function* () {
        const listening = yield* Effect.forkChild(
          Stream.runCollect(
            App.entities.settings.subscribe().pipe(Stream.take(1)),
          ),
          { startImmediately: true },
        );
        const reset = yield* App.entities.settings.reset();
        const read = yield* App.entities.settings.get();
        const [notice] = yield* Fiber.join(listening);
        return { reset, read, notice };
      }).pipe(Effect.provide(db.layer), Effect.provide(defaultBroadcaster)),
    verify: ({ reset, read, notice }, { changed }) =>
      Effect.gen(function* () {
        yield* check(
          'the value is the default again',
          read.value.theme === 'light',
        );
        yield* check(
          'it is a stored record with a newer stamp, not an absence',
          reset.meta._u !== '' &&
            reset.meta._u > changed.meta._u &&
            read.meta._u === reset.meta._u,
        );
        yield* check(
          'the change notice carries the same stamp',
          notice?.meta._u === reset.meta._u,
        );
      }),
  });
});
