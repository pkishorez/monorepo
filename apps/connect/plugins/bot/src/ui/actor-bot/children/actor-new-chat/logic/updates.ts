import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { create } from './commands.ts';
import { chosenKey, isStartable, type NewChatShape } from './shared/index.ts';

const fresh = {
  mcps: [],
  listed: false,
  unlisted: null,
  problem: null,
} as const;

export const init: InitOf<typeof NewChatShape> = ({ id }) => ({
  model: { id, picked: null, creating: false, ...fresh },
});

export const updates: UpdatesOf<typeof NewChatShape> = {
  InstancePicked: ({ key }, data) =>
    data.model.creating || !isStartable(data, key)
      ? {}
      : { model: { picked: key, ...fresh } },
  McpsListed: ({ mcps }) => ({ model: { mcps, listed: true } }),
  McpsUnlisted: ({ reason }) => ({ model: { unlisted: reason } }),
  StartAsked: ({ mcps, web }, data) => {
    const key = chosenKey(data);
    if (key === null || data.model.creating) return {};
    return {
      model: { creating: true, problem: null },
      command: create({ key, id: data.model.id, mcps, web }),
    };
  },
  Created: ({ args, failed }) =>
    failed === null
      ? {
          model: { creating: false },
          emit: { _tag: 'Started', key: args.key, chat: args.id },
        }
      : { model: { creating: false, problem: failed } },
  Dismissed: (_, { model }) =>
    model.creating ? {} : { emit: { _tag: 'Abandoned' } },
};
