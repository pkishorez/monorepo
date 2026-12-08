import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { answer } from './commands.ts';
import { sharedOf, type ForYouShape } from './shared/index.ts';

export const init: InitOf<typeof ForYouShape> = (reader) => ({
  model: { reader, answered: [], problem: null },
  state: { _tag: 'Listing' },
});

const answering = (
  { reader, answered }: InstanceOf<typeof ForYouShape>['model'],
  from: string,
  accept: boolean,
) =>
  answered.includes(from)
    ? {}
    : {
        model: { answered: [...answered, from], problem: null },
        command: answer({ reader, from, accept }),
      };

export const updates: UpdatesOf<typeof ForYouShape> = {
  AcceptChosen: ({ from }, { model }) => answering(model, from, true),
  DeclineChosen: ({ from }, { model }) => answering(model, from, false),
  AnswerEnded: ({ from, failed }, { model }) =>
    failed === null
      ? {}
      : {
          model: {
            answered: model.answered.filter((each) => each !== from),
            problem: failed,
          },
        },
};

export const listingUpdates: UpdatesOf<typeof ForYouShape, 'Listing'> = {
  LetterChosen: ({ from, id }, self) =>
    sharedOf(self).some(
      ({ from: sender, letter }) =>
        sender === from && letter.id === id && letter._tag === 'Opened',
    )
      ? { state: { _tag: 'Reading', from, id } }
      : {},
};

export const readingUpdates: UpdatesOf<typeof ForYouShape, 'Reading'> = {
  ReaderClosed: () => ({ state: { _tag: 'Listing' } }),
};
