import { Effect } from 'effect';
import { Plugin } from '@kestack/connect-plugin';
import { DatabaseError } from '@kestack/std-toolkit/db';
import {
  openProjects,
  openSessions,
  openSettings,
  type Run,
} from './entities.ts';
import { openRecords } from './records/index.ts';
import { codeTable } from './table.ts';

export const openStore = Effect.gen(function* () {
  const table = yield* Plugin.table(codeTable);
  const run: Run = (effect) =>
    effect.pipe(
      Effect.provideContext(table),
      Effect.catchIf(
        (error): error is DatabaseError => error instanceof DatabaseError,
        Effect.die,
      ),
    ) as never;
  return {
    records: yield* openRecords(run),
    sessions: yield* openSessions(run),
    projects: yield* openProjects(run),
    settings: openSettings(run),
  };
});

export type Store = Effect.Success<typeof openStore>;
