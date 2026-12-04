import type { Entity } from '@kestack/std-toolkit/core';
import { type Card, type Column, COLUMNS } from '../../../../contract/index.ts';

export const inOrder = (cards: ReadonlyArray<Card>): ReadonlyArray<Card> =>
  [...cards].sort(
    (a, b) =>
      COLUMNS.indexOf(a.column) - COLUMNS.indexOf(b.column) ||
      a.rank - b.rank ||
      a.createdAt - b.createdAt,
  );

export const inColumn = (cards: ReadonlyArray<Card>, column: Column) =>
  cards.filter((card) => card.column === column);

export const cardOf = ({
  value,
}: Entity<Card & { readonly shelf: string }>): Card => ({
  id: value.id,
  title: value.title,
  column: value.column,
  rank: value.rank,
  createdAt: value.createdAt,
  updatedAt: value.updatedAt,
});

export const listedOf = ({ id, title, column, updatedAt }: Card) => ({
  id,
  title,
  column,
  updatedAt,
});
