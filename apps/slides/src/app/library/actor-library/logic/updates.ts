import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { LibraryShape } from './shared/index.ts';
import { copyPath, openShow, reveal } from './commands.ts';

export const init: InitOf<typeof LibraryShape> = () => ({
  model: { decks: null, folder: '', problem: null },
});

export const updates: UpdatesOf<typeof LibraryShape> = {
  Located: ({ folder }) => ({ model: { folder } }),
  Listed: ({ decks }) => ({ model: { decks, problem: null } }),
  Unreachable: ({ reason }) => ({ model: { problem: reason } }),
  Opened: ({ deck }) => ({ command: openShow({ deck }) }),
  Revealed: ({ path }) => ({ command: reveal({ path }) }),
  Copied: ({ path }) => ({ command: copyPath({ path }) }),
};
