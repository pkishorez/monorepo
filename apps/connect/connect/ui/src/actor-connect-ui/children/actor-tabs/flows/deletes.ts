import { Locator } from '@kestack/kabuki/fake';
import { offers } from './asks.ts';
import type { Offer } from './asks.ts';
import { button, facts, press } from './places.ts';
import { asksAndIsAsked, decides } from './talking.ts';

const { text } = Locator;

const QUESTION = 'Delete “Buy milk”?';

const milkFor = (prompt: string) =>
  offers({
    prompt,
    about: 'Claude asks before it deletes a todo, and waits',
    answer: [
      {
        uses: 'todos_delete_todo',
        args: { todoId: '1', askFirst: QUESTION },
      },
    ],
    ends: QUESTION,
    replies: { done: 'The milk is gone.', refused: 'The milk stays.' },
    needs: [facts.todos],
  });

export const noMilk = milkFor('Take the milk off my list');

export const keptMilk = milkFor('Do I still need milk?');

export const asksToDelete = (offer: Offer) =>
  asksAndIsAsked(offer, {
    see: [text('From Todos'), button('Delete'), button('Keep')],
  });

export const deletes = decides(noMilk, 'Lets it delete the milk', {
  do: [press('Delete')],
  reply: 'done',
  see: [],
});

export const keeps = decides(keptMilk, 'Keeps the milk', {
  do: [press('Keep')],
  reply: 'refused',
  see: [],
});
