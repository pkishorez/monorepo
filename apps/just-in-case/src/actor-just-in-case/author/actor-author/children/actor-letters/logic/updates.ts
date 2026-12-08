import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { remove, save } from './commands.ts';
import { letterOf, type LettersShape } from './shared/index.ts';

const EMPTY =
  'Say who this letter is for and write a few words before keeping it.';

export const init: InitOf<typeof LettersShape> = ({ account }) => ({
  model: { account, saving: 0, problem: null },
  state: { _tag: 'Reading' },
});

export const updates: UpdatesOf<typeof LettersShape> = {
  RemoveChosen: ({ id }, self) =>
    letterOf(self, id) === null
      ? {}
      : {
          model: { saving: self.model.saving + 1, problem: null },
          ...(self.state._tag === 'Writing' && self.state.id === id
            ? { state: { _tag: 'Reading' as const } }
            : {}),
          command: remove({ account: self.model.account, id }),
        },
  SaveEnded: ({ failed, draft }, { model, state }) => ({
    model: { saving: Math.max(0, model.saving - 1), problem: failed },
    ...(failed !== null && state._tag === 'Reading'
      ? { state: { _tag: 'Writing' as const, ...draft } }
      : {}),
  }),
  RemoveEnded: ({ failed }, { model }) => ({
    model: { saving: Math.max(0, model.saving - 1), problem: failed },
  }),
};

export const readingUpdates: UpdatesOf<typeof LettersShape, 'Reading'> = {
  WriteChosen: () => ({
    model: { problem: null },
    state: { _tag: 'Writing', id: null, to: '', body: '' },
  }),
  LetterChosen: ({ id }, self) => {
    const letter = letterOf(self, id);
    return letter === null || letter.link === ''
      ? {}
      : {
          model: { problem: null },
          state: {
            _tag: 'Writing',
            id: letter.id,
            to: letter.to,
            body: letter.body,
          },
        };
  },
};

export const writingUpdates: UpdatesOf<typeof LettersShape, 'Writing'> = {
  ToTyped: ({ to }, { state }) => ({ state: { ...state, to } }),
  BodyTyped: ({ body }, { state }) => ({ state: { ...state, body } }),
  DiscardChosen: () => ({
    model: { problem: null },
    state: { _tag: 'Reading' },
  }),
  SaveChosen: (_, { model, state }) => {
    if (state.to.trim() === '' || state.body.trim() === '')
      return { model: { problem: EMPTY } };
    const { _tag, ...draft } = state;
    return {
      model: { saving: model.saving + 1, problem: null },
      state: { _tag: 'Reading' },
      command: save({ account: model.account, draft }),
    };
  },
};
