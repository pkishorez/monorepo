import { Effect, Layer } from 'effect';
import { DatabaseError } from '@kestack/std-toolkit/db';
import type { CodeTable } from '../../../db/index.ts';
import { Store } from '../contract/index.ts';
import {
  openProjects,
  openSessions,
  openSettings,
  type Run,
} from './entities.ts';
import { openRecords } from './records.ts';

const open = Effect.gen(function* () {
  const table = yield* Effect.context<CodeTable>();
  const run: Run = (effect) =>
    effect.pipe(
      Effect.provideContext(table),
      Effect.catchIf(
        (error): error is DatabaseError => error instanceof DatabaseError,
        Effect.die,
      ),
    ) as never;
  return Store.of({
    records: yield* openRecords(run),
    sessions: yield* openSessions(run),
    projects: yield* openProjects(run),
    settings: openSettings(run),
  });
});

export const StoreReal = Layer.effect(Store, open);
