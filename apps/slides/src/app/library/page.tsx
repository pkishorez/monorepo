import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Page } from '@kestack/kabuki/routing';
import { Library, LibraryView } from './actor-library/index.ts';

export const LibraryPage = Page.define({ path: '/' });

export const LibraryPageLive = LibraryPage.build({
  children: {
    library: Actor.child(Library),
  },
});

export const LibraryPageView = View.make(LibraryPageLive, ({ children }) => (
  <LibraryView instance={children.library} />
));
