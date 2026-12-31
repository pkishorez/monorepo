import { Layer } from 'effect';
import type { LiveInstance } from '@kestack/kabuki/types';
import type { Server } from '../../actor-server/index.ts';
import { localAppTools } from './own-tools/local-apps.ts';
import { memoryTools } from './own-tools/memories.ts';
import { scheduleTools } from './own-tools/schedules.ts';

export const ownTools = (server: LiveInstance<typeof Server>) =>
  Layer.mergeAll(
    scheduleTools(server),
    memoryTools(server),
    localAppTools(server),
  );
