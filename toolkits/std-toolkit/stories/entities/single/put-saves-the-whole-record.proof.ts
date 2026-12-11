import { Effect, Schema } from 'effect';
import { Proof } from 'laymos/story';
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

export default Proof.make({
  title: 'Set saves the whole record and get reads it back',
  prepare: Effect.gen(function* () {
    const db = Memory.bind(App);
    const before = yield* App.entities.settings
      .get()
      .pipe(Effect.provide(db.layer));
    yield* Proof.assert('settings start at the default', before.meta._u === '');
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
      yield* Proof.assert(
        'the first set is stored with a real stamp',
        first.meta._u !== '',
      );
      yield* Proof.assert(
        'get returns the last set, value and stamp',
        read.value.theme === 'light' &&
          read.value.weekStartsOn === 'sunday' &&
          read.meta._u === second.meta._u,
      );
      yield* Proof.assert(
        'each set moves the stamp forward',
        first.meta._u < second.meta._u,
      );
      yield* Proof.budget('StdTable.set', '50 millis');
    }),
});
