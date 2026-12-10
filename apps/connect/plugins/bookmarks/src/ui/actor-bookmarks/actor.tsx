import { View } from '@kestack/kabuki/react';
import { Plugin } from '@kestack/connect-plugin/ui';
import {
  BookmarksOn,
  BookmarksShape,
  init,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Bookmarks = BookmarksShape.build({
  init,
  on: updates,
  workers,
  data: {
    computers: Plugin.Computers.follow(() => ({})),
    picked: Plugin.Picked.follow(() => ({})),
    bookmarks: BookmarksOn.follow(({ model }) => ({
      computer: model.picked ?? '',
    })),
  },
});

export const BookmarksView = View.make(Bookmarks, (self) => <Body {...self} />);
