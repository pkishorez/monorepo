import { Layer } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View, useChildren } from '@kestack/kabuki/react';
import { Replicas, Store } from '@kestack/std-toolkit/replica';
import { Store as InMemory } from '@kestack/std-toolkit/replica/memory';
import { Chat, ChatView } from './children/actor-chat/index.ts';
import {
  Chats,
  chatsOf,
  chatsProblem,
  isListing,
} from './children/actor-chats/index.ts';
import { NewChat, NewChatView } from './children/actor-new-chat/index.ts';
import {
  BotReplicaLive,
  BotShape,
  chatKeyOf,
  chatsPropsOf,
  chattingUpdates,
  init,
  listsChats,
  nameOf,
  startingUpdates,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Bot = BotShape.build({
  init,
  on: updates,
  workers,
  provides: {
    capabilities: [...Replicas.capabilities, Store],
    layer: () => Layer.merge(Replicas.layer, InMemory.memory()),
  },
  children: {
    replicas: Actor.child(Replicas.actor([BotReplicaLive])),
    chats: Actor.child(Chats, { while: listsChats, props: chatsPropsOf }),
  },
  states: {
    Starting: {
      on: startingUpdates,
      children: {
        newChat: Actor.child(NewChat, {
          key: ({ state }) => state.id,
          input: ({ state }) => ({ id: state.id }),
          props: ({ model }) => ({ computers: model.computers }),
          emits: {
            Started: ({ computer, session }) => ({
              _tag: 'Started',
              computer,
              session,
            }),
            Abandoned: () => ({ _tag: 'ChatClosed' }),
          },
        }),
      },
    },
    Chatting: {
      on: chattingUpdates,
      children: {
        chat: Actor.child(Chat, {
          key: chatKeyOf,
          input: ({ state }) => ({
            computer: state.computer,
            session: state.session,
          }),
          props: (data) => ({
            computerName: nameOf(data, data.state.computer),
          }),
          emits: { Closed: () => ({ _tag: 'ChatClosed' }) },
        }),
      },
    },
  },
});

export const BotView = View.make(Bot, (self) => {
  const listed = self.children.chats ? [self.children.chats] : [];
  const [chats] = useChildren(listed, chatsOf);
  const [problem] = useChildren(listed, chatsProblem);
  const [listing] = useChildren(listed, isListing);
  return (
    <Body
      {...self}
      chats={chats}
      chatsProblem={problem}
      listing={listing}
      newChat={
        self._tag === 'Starting' ? (
          <NewChatView
            key={self.children.newChat.address}
            instance={self.children.newChat}
          />
        ) : null
      }
      chat={
        self._tag === 'Chatting' ? (
          <ChatView
            key={self.children.chat.address}
            instance={self.children.chat}
          />
        ) : null
      }
    />
  );
});
