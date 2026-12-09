import type { InitOf, InstanceOf, UpdatesOf } from '@kestack/kabuki/types';
import { emailOf } from '../../../../../../server/rpc/contract/index.ts';
import { emailsWith } from '../../../logic/shared/index.ts';
import { answer, share } from './commands.ts';
import { sharingOf, type PeopleShape } from './shared/index.ts';

export const init: InitOf<typeof PeopleShape> = (reader) => ({
  model: {
    reader,
    typed: '',
    refused: null,
    changes: [],
    answered: [],
    selected: null,
    flights: 0,
    me: null,
    problem: null,
  },
  state: { _tag: 'Checking' },
});

const answering = (
  { reader, answered }: InstanceOf<typeof PeopleShape>['model'],
  from: string,
  accept: boolean,
) =>
  answered.includes(from)
    ? {}
    : {
        model: { answered: [...answered, from], problem: null },
        command: answer({ reader, from, accept }),
      };

const turnedOn = () => ({ state: { _tag: 'On' as const, finding: true } });

export const updates: UpdatesOf<typeof PeopleShape> = {
  EmailTyped: ({ email }) => ({ model: { typed: email, refused: null } }),
  ShareChosen: ({ email }, self) => {
    const { model } = self;
    const added = emailsWith(
      email,
      model.reader.email,
      sharingOf(self).map((each) => each.email),
    );
    if ('refused' in added) return { model: { refused: added.refused } };
    const chosen = emailOf(email);
    return {
      model: {
        typed: '',
        refused: null,
        problem: null,
        changes: [
          ...model.changes.filter((each) => each.email !== chosen),
          { email: chosen, location: true },
        ],
      },
      command: share({ reader: model.reader, email: chosen, location: true }),
    };
  },
  StopChosen: ({ email }, { model }) => ({
    model: {
      problem: null,
      changes: [
        ...model.changes.filter((each) => each.email !== email),
        { email, location: false },
      ],
    },
    command: share({ reader: model.reader, email, location: false }),
  }),
  ShareEnded: ({ email, failed }, { model }) =>
    failed === null
      ? {}
      : {
          model: {
            problem: failed,
            changes: model.changes.filter((each) => each.email !== email),
          },
        },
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
  PersonChosen: ({ from }, { model }) => ({
    model: { selected: from, flights: model.flights + 1 },
  }),
};

export const checkingUpdates: UpdatesOf<typeof PeopleShape, 'Checking'> = {
  PermissionFound: ({ permission, paused }) => {
    if (paused) return { state: { _tag: 'Paused' } };
    switch (permission) {
      case 'granted':
        return turnedOn();
      case 'prompt':
        return { state: { _tag: 'Off' } };
      case 'denied':
      case 'unavailable':
        return { state: { _tag: 'Blocked', reason: permission } };
    }
  },
};

export const offUpdates: UpdatesOf<typeof PeopleShape, 'Off'> = {
  TurnOnChosen: turnedOn,
};

export const onUpdates: UpdatesOf<typeof PeopleShape, 'On'> = {
  PauseChosen: () => ({ state: { _tag: 'Paused' } }),
  Located: ({ spot }) => ({
    model: { me: spot },
    state: { _tag: 'On', finding: false },
  }),
  LocationRefused: ({ reason }) => ({ state: { _tag: 'Blocked', reason } }),
};

export const pausedUpdates: UpdatesOf<typeof PeopleShape, 'Paused'> = {
  TurnOnChosen: turnedOn,
};

export const blockedUpdates: UpdatesOf<typeof PeopleShape, 'Blocked'> = {
  TurnOnChosen: turnedOn,
};
