import { Actor } from '@kestack/kabuki';
import { useChild, View } from '@kestack/kabuki/react';
import {
  ForYou,
  ForYouView,
  hasAnything,
  isReading,
} from './children/actor-for-you/index.ts';
import {
  data,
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
    now: data.now,
  },
  states: {
    Reading: { on: readingUpdates },
    Writing: { on: writingUpdates },
  },
  children: {
    forYou: Actor.child(ForYou, {
      input: ({ model }) => ({
        account: model.account,
        name: model.name,
        email: model.email,
      }),
    }),
  },
});

export const LettersView = View.make(Letters, (self) => (
  <Body
    {...self}
    forYou={<ForYouView instance={self.children.forYou} />}
    sharedWithMe={useChild(self.children.forYou, hasAnything) ?? false}
    reading={useChild(self.children.forYou, isReading) ?? false}
  />
));
