import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { reload } from './commands.ts';
import type { VersionShape } from './shared/index.ts';

export const init: InitOf<typeof VersionShape> = () => ({
  state: { _tag: 'Checking' },
});

export const updates: UpdatesOf<typeof VersionShape> = {
  Found: ({ running, live, update }) => ({
    state: { _tag: 'Seen', running, live, update },
  }),
};

export const seenUpdates: UpdatesOf<typeof VersionShape, 'Seen'> = {
  ReloadChosen: () => ({ command: reload({}) }),
};
