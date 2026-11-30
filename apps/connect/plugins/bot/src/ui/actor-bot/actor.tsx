import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Replicas } from '@kestack/std-toolkit/replica';
import { Chat, ChatView } from './children/actor-chat/index.ts';
import { Chats, ChatsView } from './children/actor-chats/index.ts';
import { NewChat, NewChatView } from './children/actor-new-chat/index.ts';
import {
  BotReplica,
  BotShape,
  chatPropsOf,
  chatsPropsOf,
  init,
  listsChats,
  newChatPropsOf,
  startingOf,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Bot = BotShape.build({
  init,
  on: updates,
  workers,
  provides: {
    capabilities: [BotReplica],
    layer: () => Replicas.layer([BotReplica]),
  },
  children: {
    chats: Actor.child(Chats, {
      while: listsChats,
      props: chatsPropsOf,
      emits: {
        Opened: ({ key, chat }) => ({ _tag: 'ChatOpened', key, chat }),
      },
    }),
    newChat: Actor.child(NewChat, {
      each: startingOf,
      input: (_, id) => ({ id }),
      props: newChatPropsOf,
      emits: {
        Started: ({ key, chat }) => ({ _tag: 'Started', key, chat }),
        Abandoned: () => ({ _tag: 'NewChatClosed' }),
      },
    }),
  },
  states: {
    Chatting: {
      children: {
        chat: Actor.child(Chat, {
          key: ({ state }) => `${state.key}/${state.chat}`,
          input: ({ state }) => ({ key: state.key, chat: state.chat }),
          props: (data) => chatPropsOf(data, data.state.key),
          emits: { Deleted: () => ({ _tag: 'ChatGone' }) },
        }),
      },
    },
  },
});

export const BotView = View.make(Bot, (self) => (
  <Body
    {...self}
    chats={
      self.children.chats ? <ChatsView instance={self.children.chats} /> : null
    }
    chat={
      self._tag === 'Chatting' ? (
        <ChatView
          key={self.children.chat.address}
          instance={self.children.chat}
        />
      ) : null
    }
    newChat={self.children.newChat.map((each) => (
      <NewChatView key={each.key} instance={each} />
    ))}
  />
));
