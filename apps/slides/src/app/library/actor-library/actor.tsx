import { View } from '@kestack/kabuki/react';
import { copyPath, openShow, reveal, watchDecks } from './effects.ts';
import { LibraryShape } from './shape.ts';
import { Body } from './view/index.ts';

export const Library = LibraryShape.build({
  init: () => ({ model: { decks: null, folder: '', problem: null } }),
  on: {
    Located: ({ folder }) => ({ model: { folder } }),
    Listed: ({ decks }) => ({ model: { decks, problem: null } }),
    Unreachable: ({ reason }) => ({ model: { problem: reason } }),
    Opened: ({ deck }) => ({ command: openShow({ deck }) }),
    Revealed: ({ path }) => ({ command: reveal({ path }) }),
    Copied: ({ path }) => ({ command: copyPath({ path }) }),
  },
  workers: { watch: { run: watchDecks } },
});

export const LibraryView = View.make(Library, (self) => <Body {...self} />);
