import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { attentionOf, type ChatsShape, keyOf } from './shared/index.js';

export const init: InitOf<typeof ChatsShape> = (input) => ({
  model: { ...input, chats: {}, attention: {} },
  state: { _tag: 'Recovering' },
});

export const updates: UpdatesOf<typeof ChatsShape> = {
  Noticed: ({ key, status, unseen, at }, { model }) => {
    const held = model.chats[key];
    if (held === undefined) return {};
    const { [key]: _, ...rest } = model.attention;
    const chats = { ...model.chats, [key]: { ...held, status } };
    const seen = attentionOf(
      model.computerId,
      held.plugin,
      held.chat,
      status,
      unseen,
      at,
    );
    return {
      model: {
        chats,
        attention: seen === null ? rest : { ...rest, [key]: seen },
      },
    };
  },
  Missing: ({ key }, { model }) => {
    const { [key]: _, ...chats } = model.chats;
    return { model: { chats } };
  },
};

export const recoveringUpdates: UpdatesOf<typeof ChatsShape, 'Recovering'> = {
  Recovered: ({ cutShort, attention }, { model }) => ({
    model: {
      chats: Object.fromEntries(
        cutShort.map(({ plugin, chat }) => [
          keyOf(plugin, chat),
          { plugin, chat, fresh: null, status: null },
        ]),
      ),
      attention: Object.fromEntries(
        attention
          .filter(({ computer }) => computer === model.computerId)
          .map((each) => [keyOf(each.plugin, each.chat), each]),
      ),
    },
    state: { _tag: 'Ready' },
  }),
};

export const readyUpdates: UpdatesOf<typeof ChatsShape, 'Ready'> = {
  ChatAsked: ({ plugin, chat, fresh }, { model }) =>
    keyOf(plugin, chat) in model.chats
      ? {}
      : {
          model: {
            chats: {
              ...model.chats,
              [keyOf(plugin, chat)]: { plugin, chat, fresh, status: null },
            },
          },
        },
  Woken: ({ plugin, chat }, { model }) =>
    keyOf(plugin, chat) in model.chats
      ? {}
      : {
          model: {
            chats: {
              ...model.chats,
              [keyOf(plugin, chat)]: {
                plugin,
                chat,
                fresh: null,
                status: null,
              },
            },
          },
        },
};
