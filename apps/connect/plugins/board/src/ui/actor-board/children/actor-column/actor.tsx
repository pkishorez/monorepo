import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Card, CardView } from './children/actor-card/index.ts';
import {
  cardIdsOf,
  cardPropsOf,
  ColumnShape,
  init,
  updates,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Column = ColumnShape.build({
  init,
  on: updates,
  children: {
    card: Actor.child(Card, {
      each: cardIdsOf,
      input: (_, id) => ({ id }),
      props: cardPropsOf,
      emits: {
        Renamed: ({ title }, id) => ({ _tag: 'CardRenamed', id, title }),
        Moved: ({ column }, id) => ({ _tag: 'CardMoved', id, column }),
        DragStarted: (_, id) => ({ _tag: 'CardDragStarted', id }),
        DragEnded: () => ({ _tag: 'CardDragEnded' }),
      },
    }),
  },
});

export const ColumnView = View.make(Column, (self) => (
  <Body
    {...self}
    cards={self.children.card.map((card) => ({
      id: card.key,
      view: <CardView key={card.key} instance={card} />,
    }))}
  />
));
