import { Actor } from '@kestack/kabuki';
import { Chat } from './children/actor-chat/index.js';
import {
  chatInputOf,
  chatKeys,
  ChatsShape,
  init,
  localOf,
  updates,
  workers,
} from './logic/index.js';

export const Chats = ChatsShape.build({
  init,
  on: updates,
  workers,
  children: {
    chats: Actor.child(Chat, {
      each: ({ model }) => chatKeys(model),
      input: ({ model }, key) => chatInputOf(model, key),
      props: ({ props }, key) => ({ local: localOf(props, key) }),
      emits: {
        TurnsEnded: (_, key) => ({ _tag: 'TurnsEnded', key }),
      },
    }),
  },
});
