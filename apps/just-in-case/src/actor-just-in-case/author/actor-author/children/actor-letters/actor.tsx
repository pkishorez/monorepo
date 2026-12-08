import { View } from '@kestack/kabuki/react';
import {
  init,
  readingUpdates,
  updates,
  writingUpdates,
} from './logic/index.ts';
import { AccountLetters, LettersShape } from './logic/shared/index.ts';
import { Body } from './view/index.ts';

export const Letters = LettersShape.build({
  init,
  on: updates,
  data: {
    letters: AccountLetters.follow(({ model }) => ({ account: model.account })),
  },
  states: {
    Reading: { on: readingUpdates },
    Writing: { on: writingUpdates },
  },
});

export const LettersView = View.make(Letters, (self) => <Body {...self} />);
