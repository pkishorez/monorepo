import { View } from '@kestack/kabuki/react';
import {
  data,
  init,
  listingUpdates,
  readingUpdates,
  updates,
} from './logic/index.ts';
import { ForYouShape } from './logic/shared/index.ts';
import { Body } from './view/index.ts';

export const ForYou = ForYouShape.build({
  init,
  on: updates,
  data,
  states: {
    Listing: { on: listingUpdates },
    Reading: { on: readingUpdates },
  },
});

export const ForYouView = View.make(ForYou, (self) => <Body {...self} />);
