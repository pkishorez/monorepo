import { BotPlugin } from '@kestack/connect-plugin-bot/api';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect-plugin/ui';
import { Replicas } from '@kestack/std-toolkit/replica';
import { ChatPageLive, ChatPageView } from './chat/page.tsx';
import { Chats, ChatsView } from './children/actor-chats/index.ts';
import { NewChat, NewChatView } from './children/actor-new-chat/index.ts';
import {
  BotReplica,
  BotShape,
  chatsPropsOf,
  init,
  listsChats,
  startingOf,
  updates,
  workers,
} from './logic/index.ts';
import { Body, NestedBody } from './view/index.ts';

export const Bot = BotShape.build({
  init,
  on: updates,
  workers,
  data: { instances: PluginUi.readInstances(BotPlugin) },
  provides: {
    capabilities: [BotReplica],
    layer: () => Replicas.layer([BotReplica]),
  },
  pages: { Chat: ChatPageLive },
  children: {
    chats: Actor.child(Chats, {
      while: listsChats,
      props: chatsPropsOf,
    }),
    newChat: Actor.child(NewChat, {
      each: startingOf,
      input: (_, id) => ({ id }),
      emits: {
        Started: ({ key, chat }) => ({ _tag: 'Started', key, chat }),
        Abandoned: () => ({ _tag: 'NewChatClosed' }),
      },
    }),
  },
});

export const BotView = View.make(Bot, (self) => (
  <Body
    {...self}
    chat={
      self.children.Chat ? <ChatPageView instance={self.children.Chat} /> : null
    }
    newChat={self.children.newChat.map((each) => (
      <NewChatView key={each.key} instance={each} />
    ))}
  />
));

export const BotNestedView = View.make(Bot, (self) => (
  <NestedBody
    {...self}
    chats={
      self.children.chats ? <ChatsView instance={self.children.chats} /> : null
    }
  />
));
