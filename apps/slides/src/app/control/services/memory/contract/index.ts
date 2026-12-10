import { Context } from 'effect';
import type { Effect } from 'effect';
import type { StageSize, Watched } from '../../../../logic/shared/index.ts';

export class Memory extends Context.Service<Memory, MemoryService>()(
  'Control/service/Memory',
) {}

export interface Remembered {
  readonly watched: ReadonlyArray<Watched>;
  readonly follow: boolean;
  readonly stageSize: StageSize;
  readonly onTop: boolean;
}

export interface MemoryService {
  readonly recall: (show: string) => Effect.Effect<Remembered | null>;
  readonly keep: (show: string, remembered: Remembered) => Effect.Effect<void>;
}
