import { Effect, Stream } from 'effect';
import { View } from '@kestack/kabuki/react';
import { Plugin } from '@kestack/connect-plugin/ui';
import {
  bookmarks,
  BookmarksShape,
  init,
  keptPick,
  updates,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Bookmarks = BookmarksShape.build({
  init,
  on: updates,
  data: {
    computers: {
      read: ({ set }) => Stream.runForEach(Plugin.computers, set),
    },
    everywhere: {
      read: ({ set }) =>
        Stream.runForEach(bookmarks.everywhere.watch(), (seen) =>
          set(Object.fromEntries(seen)),
        ),
    },
    remembered: {
      read: ({ set }) => Effect.flatMap(Effect.sync(keptPick), set),
    },
  },
});

export const BookmarksView = View.make(Bookmarks, (self) => <Body {...self} />);
