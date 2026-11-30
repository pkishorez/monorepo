import type { UpdatesOf } from '@kestack/kabuki/types';
import { retry } from './commands.ts';
import type { HomeShape } from './shared/index.ts';

export const updates: UpdatesOf<typeof HomeShape> = {
  Retried: () => ({ command: retry({}) }),
};
