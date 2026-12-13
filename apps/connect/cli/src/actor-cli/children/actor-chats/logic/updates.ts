import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { type ChatsShape, liveKeyOf, liveOfChild } from './shared/index.js';

export const init: InitOf<typeof ChatsShape> = (input) => ({
  model: { ...input, live: {} },
});

export const updates: UpdatesOf<typeof ChatsShape> = {
  TurnAsked: ({ plugin, chat }, { model }) => {
    const key = liveKeyOf(plugin, chat);
    const held = model.live[key];
    return {
      model: {
        live: {
          ...model.live,
          [key]:
            held === undefined
              ? { plugin, chat, round: 0, again: false }
              : { ...held, again: true },
        },
      },
    };
  },
  TurnsEnded: ({ key }, { model }) => {
    const live = liveOfChild(key);
    const held = model.live[live];
    if (held === undefined || `${live}#${held.round}` !== key) return {};
    if (held.again)
      return {
        model: {
          live: {
            ...model.live,
            [live]: { ...held, round: held.round + 1, again: false },
          },
        },
      };
    const { [live]: _, ...rest } = model.live;
    return { model: { live: rest } };
  },
};
