import { Effect, Schema } from 'effect';
import { check, promise } from '../../../../../core/__tests__/promise.ts';
import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { ESchema } from '@kestack/std-toolkit/eschema';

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
