import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { PROMPT_MAX } from '../../../../../server/rpc/bot/contract/index.ts';
import { cancel, deliver, repick } from './commands.ts';
import type { ChatShape } from './shared/index.ts';

export const init: InitOf<typeof ChatShape> = ({ computer, session }) => ({
  model: {
    computer,
    session,
    mcps: [],
    listed: false,
    unlisted: null,
    editing: false,
    saving: false,
    sending: [],
    delivered: null,
    stopping: false,
    problem: null,
  },
});

export const updates: UpdatesOf<typeof ChatShape> = {
  McpsListed: ({ mcps }) => ({
    model: { mcps, listed: true, unlisted: null },
  }),
  McpsUnlisted: ({ reason }) => ({ model: { unlisted: reason } }),
  Sent: ({ id, text }, { model }) => {
    const said = text.trim();
    if (said === '' || model.sending.length > 0) return {};
    if (said.length > PROMPT_MAX)
      return {
        model: {
          problem: `A message can be up to ${PROMPT_MAX.toLocaleString()} characters.`,
        },
      };
    return {
      model: { sending: [...model.sending, id], problem: null },
      command: deliver({
        computer: model.computer,
        session: model.session,
        id,
        text: said,
      }),
    };
  },
  Delivered: ({ args, failed }, { model }) => ({
    model: {
      sending: model.sending.filter((id) => id !== args.id),
      ...(failed === null ? { delivered: args.id } : { problem: failed }),
    },
  }),
  Stopped: (_, { model }) =>
    model.stopping
      ? {}
      : {
          model: { stopping: true, problem: null },
          command: cancel({ computer: model.computer, session: model.session }),
        },
  Cancelled: () => ({ model: { stopping: false } }),
  CancelFailed: ({ reason }) => ({
    model: { stopping: false, problem: reason },
  }),
  EditOpened: () => ({ model: { editing: true, unlisted: null } }),
  EditClosed: () => ({ model: { editing: false } }),
  McpsPicked: ({ mcps }, { model }) =>
    model.saving
      ? {}
      : {
          model: { saving: true, problem: null },
          command: repick({
            computer: model.computer,
            session: model.session,
            mcps,
          }),
        },
  Repicked: ({ failed }) =>
    failed === null
      ? { model: { saving: false, editing: false } }
      : { model: { saving: false, problem: failed } },
  Left: () => ({ emit: { _tag: 'Closed' } }),
  ProblemDismissed: () => ({ model: { problem: null } }),
};
