import { Effect } from 'effect';
import type { Harnesses } from '../harnesses/index.ts';
import type { Projects } from '../projects/index.ts';
import type { Store } from '../store/index.ts';
import { openDrivers } from './drive/index.ts';
import { openReading } from './read/index.ts';
import { openRun } from './run/index.ts';

export const openSessions = (
  store: Store,
  projects: Projects,
  harnesses: Harnesses,
) =>
  Effect.gen(function* () {
    const drivers = yield* openDrivers(harnesses.autoMode);
    const run = yield* openRun({ store, projects, harnesses, drivers });
    return { ...openReading(store), ...run };
  });

export type Sessions = Effect.Success<ReturnType<typeof openSessions>>;
