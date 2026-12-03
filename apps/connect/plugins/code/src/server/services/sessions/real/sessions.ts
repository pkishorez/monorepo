import { Effect } from 'effect';
import type { HarnessesService } from '../../harnesses/contract/index.ts';
import type { ProjectsService } from '../../projects/contract/index.ts';
import type { StoreService } from '../../store/contract/index.ts';
import { openReading } from './read/read.ts';
import { openRun } from './run/run.ts';

export const openSessions = (
  store: StoreService,
  projects: ProjectsService,
  harnesses: HarnessesService,
) =>
  Effect.gen(function* () {
    const run = yield* openRun({
      store,
      projects,
      harnesses,
      drivers: harnesses.drivers,
    });
    return { ...openReading(store), ...run };
  });
