import type { DatabaseSync } from 'node:sqlite';
import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Database, DatabaseFailed } from '../contract/index.ts';

const State = Schema.Struct({
  opens: Schema.Boolean,
  files: Schema.Array(Schema.String),
});

const nodeSQLite = Effect.promise(() => import('node:sqlite'));
const nodeDriver = Effect.promise(
  () => import('@kestack/std-toolkit/sqlite/node'),
);

const opening = (opens: boolean, description: string) =>
  Fake.control(State, Schema.Struct({}).annotate({ description }), (_, state) =>
    SubscriptionRef.update(state, (now) => ({ ...now, opens })),
  );

export const database = Fake.make({
  name: 'database',
  state: State,
  initial: { opens: true, files: [] },
  controls: {
    StopOpening: opening(false, 'Refuses to open any file from now on.'),
    OpenAgain: opening(true, 'Opens files again, with what they held.'),
  },
  layer: (state) =>
    Layer.effect(Database)(
      Effect.map(
        Effect.acquireRelease(
          Effect.sync(() => new Map<string, DatabaseSync>()),
          (files) =>
            Effect.sync(() => {
              for (const file of files.values()) file.close();
            }),
        ),
        (files) => ({
          open: (name) =>
            Effect.gen(function* () {
              if (!(yield* SubscriptionRef.get(state)).opens)
                return yield* new DatabaseFailed({
                  name,
                  message: `Could not open ${name}: the disk refuses`,
                });
              const { DatabaseSync } = yield* nodeSQLite;
              const file = files.get(name) ?? new DatabaseSync(':memory:');
              files.set(name, file);
              yield* SubscriptionRef.update(state, (now) => ({
                ...now,
                files: [...files.keys()],
              }));
              return (yield* nodeDriver).NodeSQLite.database({
                database: file,
              });
            }),
        }),
      ),
    ),
});
