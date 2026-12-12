import { Effect, Fiber, Schema, Stream } from 'effect';
import { check, promise } from '../../../../../core/__tests__/promise.ts';
import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import { StdTable } from '@kestack/std-toolkit/db';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { ESchema } from '@kestack/std-toolkit/eschema';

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
