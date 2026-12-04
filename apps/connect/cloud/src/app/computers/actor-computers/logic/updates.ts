import type { UpdatesOf } from '@kestack/kabuki/types';
import { retry } from './commands.ts';
import type { ComputersShape } from './shared/index.ts';

export const updates: UpdatesOf<typeof ComputersShape> = {
  Retried: () => ({ command: retry({}) }),
};
