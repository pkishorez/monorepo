import { Effect, Schema } from 'effect';
import {
  budget,
  check,
  promise,
} from '../../../../../core/__tests__/promise.ts';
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
