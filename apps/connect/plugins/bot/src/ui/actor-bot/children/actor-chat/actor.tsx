import { Actor } from '@kestack/kabuki';
import { View, useChild } from '@kestack/kabuki/react';
import {
  ChatMessages,
  messagesLoading,
  messagesOf,
  messagesProblem,
} from './children/actor-chat-messages/index.ts';
import {
  ChatSession,
  sessionLoading,
  sessionOf,
  sessionProblem,
} from './children/actor-chat-session/index.ts';
import { ChatShape, init, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Chat = ChatShape.build({
  init,
  on: updates,
  workers,
  children: {
    messages: Actor.child(ChatMessages, {
      props: ({ model }) => ({
        computer: model.computer,
        session: model.session,
      }),
    }),
    session: Actor.child(ChatSession, {
      props: ({ model }) => ({
        computer: model.computer,
        session: model.session,
      }),
    }),
  },
});

export const ChatView = View.make(Chat, (self) => (
  <Body
    {...self}
    messages={useChild(self.children.messages, messagesOf)}
    messagesLoading={useChild(self.children.messages, messagesLoading)}
    messagesProblem={useChild(self.children.messages, messagesProblem)}
    session={useChild(self.children.session, sessionOf)}
    sessionLoading={useChild(self.children.session, sessionLoading)}
    sessionProblem={useChild(self.children.session, sessionProblem)}
  />
));
