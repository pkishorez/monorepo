import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { create } from './commands.ts';
import { chosenOf } from './shared/index.ts';
import type { NewChatShape } from './shared/index.ts';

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
  ComputerPicked: ({ computer }, { model, props }) =>
    model.creating ||
    !props.computers.some((each) => each.id === computer && each.reachable)
      ? {}
      : { model: { picked: computer, ...fresh } },
  ComputerUnpicked: (_, { model }) =>
    model.creating ? {} : { model: { picked: null, ...fresh } },
  McpsListed: ({ mcps }) => ({ model: { mcps, listed: true } }),
  McpsUnlisted: ({ reason }) => ({ model: { unlisted: reason } }),
  StartAsked: ({ mcps }, data) => {
    const chosen = chosenOf(data);
    if (chosen === null || !chosen.reachable || data.model.creating) return {};
    return {
      model: { creating: true, problem: null },
      command: create({ computer: chosen.id, id: data.model.id, mcps }),
    };
  },
  Created: ({ args, failed }) =>
    failed === null
      ? {
          model: { creating: false },
          emit: { _tag: 'Started', computer: args.computer, session: args.id },
        }
      : { model: { creating: false, problem: failed } },
  Dismissed: () => ({ emit: { _tag: 'Abandoned' } }),
};
