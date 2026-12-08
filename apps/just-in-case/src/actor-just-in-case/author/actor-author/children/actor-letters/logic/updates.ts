import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { remove, save } from './commands.ts';
import {
  latestOpening,
  yearsFrom,
} from '../../../../../../server/rpc/contract/index.ts';
import { emailsWith } from '../../../logic/shared/index.ts';
import { letterOf, nowOf, type LettersShape } from './shared/index.ts';

const EMPTY =
  'Say who this letter is for and write a few words before keeping it.';

const recipientsWith = (
  typed: string,
  own: string,
  recipients: ReadonlyArray<string>,
) => {
  const added = emailsWith(typed, own, recipients);
  return 'refused' in added ? added : { recipients: added.emails };
};

export const init: InitOf<typeof LettersShape> = ({
  account,
  name,
  email,
}) => ({
  model: { account, name, email, saving: 0, problem: null },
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
      ? {
          state: {
            _tag: 'Writing' as const,
            ...draft,
            recipient: '',
            refused: null,
          },
        }
      : {}),
  }),
  RemoveEnded: ({ failed }, { model }) => ({
    model: { saving: Math.max(0, model.saving - 1), problem: failed },
  }),
};

export const readingUpdates: UpdatesOf<typeof LettersShape, 'Reading'> = {
  WriteChosen: (_, self) =>
    nowOf(self) === 0
      ? {}
      : {
          model: { problem: null },
          state: {
            _tag: 'Writing',
            id: null,
            to: '',
            body: '',
            opensAt: yearsFrom(nowOf(self), 1),
            public: false,
            recipients: [],
            recipient: '',
            refused: null,
          },
        },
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
            opensAt: letter.opensAt,
            public: letter.public,
            recipients: letter.recipients,
            recipient: '',
            refused: null,
          },
        };
  },
};

export const writingUpdates: UpdatesOf<typeof LettersShape, 'Writing'> = {
  ToTyped: ({ to }, { state }) => ({ state: { ...state, to } }),
  BodyTyped: ({ body }, { state }) => ({ state: { ...state, body } }),
  OpensAtChosen: ({ opensAt }, self) => ({
    state: {
      ...self.state,
      opensAt: Math.min(opensAt, latestOpening(nowOf(self))),
    },
  }),
  PublicChosen: ({ public: shared }, { state }) => ({
    state: { ...state, public: shared },
  }),
  RecipientTyped: ({ recipient }, { state }) => ({
    state: { ...state, recipient, refused: null },
  }),
  RecipientAdded: ({ email }, { model, state }) => {
    const added = recipientsWith(email, model.email, state.recipients);
    return {
      state:
        'refused' in added
          ? { ...state, refused: added.refused }
          : {
              ...state,
              recipients: added.recipients,
              recipient: '',
              refused: null,
            },
    };
  },
  RecipientRemoved: ({ email }, { state }) => ({
    state: {
      ...state,
      recipients: state.recipients.filter((each) => each !== email),
    },
  }),
  DiscardChosen: () => ({
    model: { problem: null },
    state: { _tag: 'Reading' },
  }),
  SaveChosen: (_, { model, state }) => {
    if (state.to.trim() === '' || state.body.trim() === '')
      return { model: { problem: EMPTY } };
    const { id, to, body, opensAt, recipient, recipients } = state;
    const added =
      recipient.trim() === ''
        ? { recipients }
        : recipientsWith(recipient, model.email, recipients);
    if ('refused' in added)
      return { state: { ...state, refused: added.refused } };
    const { account, name, email } = model;
    return {
      model: { saving: model.saving + 1, problem: null },
      state: { _tag: 'Reading' },
      command: save({
        author: { account, name, email },
        draft: {
          id,
          to,
          body,
          opensAt,
          public: state.public,
          recipients: added.recipients,
        },
      }),
    };
  },
};
