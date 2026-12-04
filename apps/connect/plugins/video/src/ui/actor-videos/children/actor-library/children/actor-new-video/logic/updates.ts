import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { create, remember } from './commands.ts';
import {
  chosenOf,
  computerNameOf,
  linkProblemOf,
  NOT_YOUTUBE,
  type NewVideoShape,
  refusalOf,
  strengthOf,
} from './shared/index.ts';

export const init: InitOf<typeof NewVideoShape> = () => ({
  model: {
    link: '',
    strength: null,
    chosen: null,
    creating: false,
    problem: null,
    existing: null,
  },
});

export const updates: UpdatesOf<typeof NewVideoShape> = {
  LinkChanged: ({ link }, { model }) =>
    model.creating
      ? {}
      : {
          model: {
            link,
            existing: null,
            problem:
              model.problem === NOT_YOUTUBE && link.trim() !== ''
                ? linkProblemOf(link)
                : null,
          },
        },
  StrengthPicked: ({ strength }, { model }) =>
    model.creating
      ? {}
      : {
          model: { strength },
          command: remember({ patch: { strength } }),
        },
  InstancePicked: ({ key }, data) =>
    data.model.creating ||
    !data.props.choices.some((each) => each.key === key && each.reason === null)
      ? {}
      : {
          model: { chosen: key, problem: null, existing: null },
          command: remember({ patch: { instance: key } }),
        },
  CreateAsked: (_, data) => {
    if (data.model.creating) return {};
    const problem = linkProblemOf(data.model.link);
    if (problem !== null) return { model: { problem, existing: null } };
    const chosen = chosenOf(data);
    if (chosen === null || refusalOf(data) !== null) return {};
    return {
      model: { creating: true, problem: null, existing: null },
      command: create({
        key: chosen.key,
        url: data.model.link.trim(),
        strength: strengthOf(data),
      }),
    };
  },
  ExistingOpened: (_, { model }) =>
    model.existing === null
      ? {}
      : { emit: { _tag: 'Opened', ...model.existing } },
  Dismissed: (_, { model }) =>
    model.creating ? {} : { emit: { _tag: 'Abandoned' } },
  CreateEnded: ({ args, outcome }, data) => {
    switch (outcome._tag) {
      case 'Made':
        return {
          model: { creating: false },
          emit: { _tag: 'Created', key: args.key, id: outcome.id },
        };
      case 'Exists':
        return {
          model: {
            creating: false,
            existing: { key: args.key, id: outcome.id },
            problem: `This video is already on ${computerNameOf(data, args.key)}.`,
          },
        };
      case 'Refused':
        return { model: { creating: false, problem: outcome.message } };
    }
  },
  Remembered: () => ({}),
};
