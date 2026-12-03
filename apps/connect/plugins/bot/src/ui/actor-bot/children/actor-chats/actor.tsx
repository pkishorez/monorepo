import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect-plugin/ui';
import { BotPlugin } from '@kestack/connect-plugin-bot/api';
import {
  ChatsShape,
  keysOf,
  ListedChats,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Chats = ChatsShape.build({
  on: updates,
  workers,
  data: {
    chats: ListedChats.follow(keysOf),
    instances: PluginUi.readInstances(BotPlugin),
  },
});

export const ChatsView = View.make(Chats, (self) => <Body {...self} />);
