import { Actor } from '@kestack/kabuki';
import { Chat } from './children/actor-chat/index.js';
import {
  chatInputOf,
  chatKeys,
  ChatsShape,
  init,
  localOf,
  operations,
  readyUpdates,
  recoveringUpdates,
  recoveringWorkers,
  updates,
} from './logic/index.js';

export const Chats = ChatsShape.build({
  init,
  on: updates,
  operations,
  children: {
    chats: Actor.child(Chat, {
      each: ({ model }) => chatKeys(model),
      input: ({ model }, key) => chatInputOf(model, key),
      props: ({ props }, key) => ({
        local: localOf(props, key),
        off: props.off,
      }),
      emits: {
        Noticed: ({ status, unseen, at }, key) => ({
          _tag: 'Noticed',
          key,
          status,
          unseen,
          at,
        }),
        Missing: (_, key) => ({ _tag: 'Missing', key }),
      },
    }),
  },
  states: {
    Recovering: { on: recoveringUpdates, workers: recoveringWorkers },
    Ready: { on: readyUpdates },
  },
});
