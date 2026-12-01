import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { keyOf } from '@kestack/connect/plugin/ui';
import { ChatPage } from '../logic/shared/index.ts';
import { Chat, ChatView } from './actor-chat/index.ts';

export const ChatPageLive = ChatPage.build({
  children: {
    chat: Actor.child(Chat, {
      input: ({ props }) => ({
        key: keyOf(props.params),
        chat: props.params.chat,
      }),
    }),
  },
});

export const ChatPageView = View.make(ChatPageLive, ({ children }) => (
  <ChatView instance={children.chat} />
));
