import { type Card, type Column, COLUMNS } from '../plugin.ts';

export const TITLES: Record<Column, string> = {
  todo: 'To do',
  doing: 'Doing',
  done: 'Done',
};

export const EMPTY: Record<Column, string> = {
  todo: 'Nothing to do yet. Add a card below.',
  doing: 'Nothing in progress. Move a card here when you start it.',
  done: 'Finished cards land here.',
};

export interface Move {
  readonly id: string;
  readonly column: Column;
  readonly before: string | null;
}

export const neighbours = (column: Column) => {
  const at = COLUMNS.indexOf(column);
  return {
    previous: COLUMNS[at - 1] ?? null,
    next: COLUMNS[at + 1] ?? null,
  };
};

export const arranged = (
  cards: ReadonlyArray<Card>,
  { id, column, before }: Move,
): ReadonlyArray<Card> => {
  const card = cards.find((each) => each.id === id);
  if (card === undefined || before === id) return cards;
  const rest = cards.filter((each) => each.id !== id);
  const at = rest.findIndex(
    (each) => each.id === before && each.column === column,
  );
  const moved = { ...card, column };
  return at === -1
    ? [...rest, moved]
    : [...rest.slice(0, at), moved, ...rest.slice(at)];
};

export const isStill = (
  cards: ReadonlyArray<Card>,
  { id, column, before }: Move,
) => {
  if (before === id) return true;
  const inColumn = cards.filter((card) => card.column === column);
  const at = inColumn.findIndex((card) => card.id === id);
  if (at === -1) return false;
  return (inColumn[at + 1]?.id ?? null) === before;
};

export const shortened = (title: string, most: number) =>
  title.length <= most ? title : `${title.slice(0, most - 1).trimEnd()}…`;
