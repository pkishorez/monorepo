import type { InstanceOf, InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { chatKeyOf } from './shared/index.ts';
import type { BotShape } from './shared/index.ts';

const knownComputer = ({ model }: InstanceOf<typeof BotShape>, id: string) =>
  model.computers.some((each) => each.id === id);

export const init: InitOf<typeof BotShape> = () => ({
  model: { computers: [], heard: false, left: null },
  state: { _tag: 'Browsing' },
});

export const updates: UpdatesOf<typeof BotShape> = {
  ComputersChanged: ({ computers }) => ({ model: { computers, heard: true } }),
  NewChatOpened: ({ id }) => ({
    model: { left: null },
    state: { _tag: 'Starting', id },
  }),
  ChatOpened: ({ computer, session }, data) =>
    knownComputer(data, computer)
      ? {
          model: { left: null },
          state: { _tag: 'Chatting', computer, session },
        }
      : {},
  Started: ({ computer, session }) => ({
    state: { _tag: 'Chatting', computer, session },
  }),
};

export const startingUpdates: UpdatesOf<typeof BotShape, 'Starting'> = {
  ChatClosed: () => ({ state: { _tag: 'Browsing' } }),
};

export const chattingUpdates: UpdatesOf<typeof BotShape, 'Chatting'> = {
  ChatClosed: (_, data) => ({
    model: { left: chatKeyOf(data) },
    state: { _tag: 'Browsing' },
  }),
};
