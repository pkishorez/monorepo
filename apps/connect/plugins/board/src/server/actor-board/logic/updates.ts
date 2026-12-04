import type { InitOf, UpdatesOf } from '@kestack/kabuki/types';
import { type BoardShape, inOrder } from './shared/index.ts';

export const init: InitOf<typeof BoardShape> = () => ({
  state: { _tag: 'Opening' },
  model: { cards: [] },
});

const opening: UpdatesOf<typeof BoardShape, 'Opening'> = {
  Opened: ({ cards }) => ({ state: { _tag: 'Open' }, model: { cards } }),
  OpenFailed: ({ why }) => ({ state: { _tag: 'Failed', why } }),
};

const open: UpdatesOf<typeof BoardShape, 'Open'> = {
  Added: ({ card }, { model }) => ({
    model: { cards: inOrder([...model.cards, card]) },
  }),
  Moved: ({ id, column, updatedAt, ranks }, { model }) => {
    const ranked = new Map(ranks.map((card) => [card.id, card.rank]));
    return {
      model: {
        cards: inOrder(
          model.cards.map((card) => ({
            ...card,
            rank: ranked.get(card.id) ?? card.rank,
            ...(card.id === id ? { column, updatedAt } : {}),
          })),
        ),
      },
    };
  },
  Renamed: ({ card }, { model }) => ({
    model: {
      cards: model.cards.map((held) => (held.id === card.id ? card : held)),
    },
  }),
  Removed: ({ id }, { model }) => ({
    model: { cards: model.cards.filter((card) => card.id !== id) },
  }),
};

export const updates = { Opening: opening, Open: open };
