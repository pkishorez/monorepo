import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect/plugin/ui';
import {
  ChatMessages,
  ChatRow,
  ChatShape,
  init,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';
import { BotPlugin } from '@kestack/connect-plugin-bot/api';

export const Chat = ChatShape.build({
  init,
  on: updates,
  workers,
  data: {
    chat: ChatRow.follow(({ model }) => ({ key: model.key, chat: model.chat })),
    messages: ChatMessages.follow(({ model }) => ({
      key: model.key,
      chat: model.chat,
    })),
    instances: PluginUi.readInstances(BotPlugin),
  },
});

export const ChatView = View.make(Chat, (self) => <Body {...self} />);
