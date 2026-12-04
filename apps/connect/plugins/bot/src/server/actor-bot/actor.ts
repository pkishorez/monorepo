import { Layer } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Chats } from './capabilities/chats/contract/index.ts';
import { chatsOver } from './capabilities/chats/real/index.ts';
import { Mcps } from './capabilities/mcps/contract/index.ts';
import { mcpsOver } from './capabilities/mcps/real/index.ts';
import { Chat } from './children/actor-chat/index.ts';
import {
  answeringOf,
  BotShape,
  chatInputOf,
  chatPropsOf,
  data,
  init,
  openingUpdates,
  openingWorkers,
  operations,
  updates,
} from './logic/index.ts';

export const Bot = BotShape.build({
  init,
  on: updates,
  data,
  operations,
  provides: {
    capabilities: [Chats, Mcps],
    layer: (self) => Layer.merge(chatsOver(self), mcpsOver(self)),
  },
  states: {
    Opening: { on: openingUpdates, workers: openingWorkers },
    Open: {
      children: {
        chats: Actor.child(Chat, {
          each: answeringOf,
          input: chatInputOf,
          props: chatPropsOf,
          emits: { Answered: (_, chat) => ({ _tag: 'Answered', chat }) },
        }),
      },
    },
  },
});
