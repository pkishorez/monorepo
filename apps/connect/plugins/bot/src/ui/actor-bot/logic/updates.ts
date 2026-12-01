import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { canStart, chatRouteOf, type BotShape } from './shared/index.ts';

export const init: InitOf<typeof BotShape> = () => ({
  model: { starting: null, dropped: [] },
});

export const updates: UpdatesOf<typeof BotShape> = {
  NewChatOpened: ({ id }, data) =>
    canStart(data) ? { model: { starting: id } } : {},
  NewChatClosed: () => ({ model: { starting: null } }),
  Started: ({ key, chat }) => ({
    model: { starting: null },
    command: Router.push(chatRouteOf({ key, chat })),
  }),
  Dropped: ({ keys }) => ({ model: { dropped: keys } }),
};
