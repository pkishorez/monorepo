import { View } from '@kestack/kabuki/react';
import {
  ChatMessages,
  ChatRow,
  ChatShape,
  init,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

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
  },
});

export const ChatView = View.make(Chat, (self) => <Body {...self} />);
