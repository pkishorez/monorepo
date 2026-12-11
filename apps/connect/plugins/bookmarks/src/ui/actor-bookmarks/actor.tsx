import { View } from '@kestack/kabuki/react';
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
    bookmarks: BookmarksOn.follow(({ props }) => ({
      computer: props.computer.id,
    })),
  },
});

export const BookmarksView = View.make(Bookmarks, (self) => <Body {...self} />);
