import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import {
  type BotShape,
  withApproval,
  withBot,
  withSession,
} from './shared/index.ts';

export const init: InitOf<typeof BotShape> = () => ({
  state: { _tag: 'Opening' },
  model: { bots: [], sessions: [], approvals: [], favourites: [] },
});

export const openingUpdates: UpdatesOf<typeof BotShape, 'Opening'> = {
  Opened: (rows) => ({ state: { _tag: 'Open' }, model: rows }),
  OpenFailed: ({ why }) => ({ state: { _tag: 'Failed', why } }),
};

export const updates: UpdatesOf<typeof BotShape> = {
  BotSaved: ({ bot }, { model }) => ({ model: { bots: withBot(model, bot) } }),
  BotRemoved: ({ id }, { model }) => ({
    model: {
      bots: model.bots.filter((bot) => bot.id !== id),
      sessions: model.sessions.filter((session) => session.bot !== id),
      approvals: model.approvals.filter((approval) => approval.bot !== id),
    },
  }),
  SessionSaved: ({ session }, { model }) => ({
    model: { sessions: withSession(model, session) },
  }),
  ApprovalSaved: ({ approval }, { model }) => ({
    model: { approvals: withApproval(model, approval) },
  }),
  FavouritesSaved: ({ favourites }) => ({ model: { favourites } }),
};
