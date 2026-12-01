import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { ChatsShape, keysOf, ListedChats, updates } from './logic/index.ts';
import { Body } from './view/index.ts';
import { BotPlugin } from '@kestack/connect-plugin-bot/api';

export const Chats = ChatsShape.build({
  on: updates,
  data: {
    chats: ListedChats.follow(keysOf),
    instances: PluginUi.readInstances(BotPlugin),
  },
});

export const ChatsView = View.make(Chats, (self) => <Body {...self} />);
