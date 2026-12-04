import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import type { BotShape } from './shared/index.ts';

export const init: InitOf<typeof BotShape> = () => ({
  model: { replies: [], writes: 0 },
  state: { _tag: 'Opening' },
});

export const updates: UpdatesOf<typeof BotShape> = {
  Wrote: (_, { model }) => ({ model: { writes: model.writes + 1 } }),
  Claimed: ({ reply }, { model }) =>
    model.replies.some(({ chat }) => chat === reply.chat)
      ? {}
      : { model: { replies: [...model.replies, reply] } },
  Written: ({ chat }, { model }) => ({
    model: {
      replies: model.replies.map((reply) =>
        reply.chat === chat && reply.phase === 'claimed'
          ? { ...reply, phase: 'answering' as const }
          : reply,
      ),
    },
  }),
  Released: ({ chat, answer }, { model }) => ({
    model: {
      replies: model.replies.filter(
        (reply) => reply.chat !== chat || reply.answer !== answer,
      ),
    },
  }),
  Stopping: ({ chat }, { model }) => ({
    model: {
      replies: model.replies.map((reply) =>
        reply.chat === chat ? { ...reply, phase: 'stopping' as const } : reply,
      ),
    },
  }),
  Answered: ({ chat }, { model }) => ({
    model: { replies: model.replies.filter((reply) => reply.chat !== chat) },
  }),
};

export const opening: UpdatesOf<typeof BotShape, 'Opening'> = {
  Opened: () => ({ state: { _tag: 'Open' } }),
  OpenFailed: ({ why }) => ({ state: { _tag: 'Failed', why } }),
};
