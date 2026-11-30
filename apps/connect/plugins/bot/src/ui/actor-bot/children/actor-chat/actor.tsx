import { View } from '@kestack/kabuki/react';
import {
  ChatMessages,
  ChatSession,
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
    session: ChatSession.follow(({ model }) => ({
      computer: model.computer,
      session: model.session,
    })),
    messages: ChatMessages.follow(({ model }) => ({
      computer: model.computer,
      session: model.session,
    })),
  },
});

export const ChatView = View.make(Chat, (self) => <Body {...self} />);
