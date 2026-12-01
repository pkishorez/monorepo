import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { Router } from '@kestack/kabuki/routing';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { canStart, chatRouteOf, type BotShape } from './shared/index.ts';

export const init: InitOf<typeof BotShape> = () => ({
  model: { starting: null, beside: false, dropped: [] },
});

export const updates: UpdatesOf<typeof BotShape> = {
  NewChatOpened: ({ id, beside }, data) =>
    canStart(data) ? { model: { starting: id, beside } } : {},
  NewChatClosed: () => ({ model: { starting: null } }),
  Started: ({ key, chat }, { model }) => ({
    model: { starting: null },
    command: (model.beside ? Router.replace : Router.push)(
      chatRouteOf({ key, chat }),
    ),
  }),
  UpAsked: () => ({ command: PluginUi.home() }),
  Dropped: ({ keys }) => ({ model: { dropped: keys } }),
};
