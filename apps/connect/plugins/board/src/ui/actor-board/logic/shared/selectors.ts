import { Cause, Exit, Schema } from 'effect';
import type { InstanceOf } from '@kestack/kabuki/types';
import { type Card, Column } from '@kestack/connect-plugin-board/api';
import type { BoardShape, Move } from './shape.ts';

type Data = InstanceOf<typeof BoardShape>;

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

export const shownOf = ({ model }: Data): ReadonlyArray<Card> => {
  const cards = (model.cards ?? []).map((card) => {
    const title = model.renaming[card.id];
    return title === undefined ? card : { ...card, title };
  });
  return model.moving === null ? cards : arranged(cards, model.moving);
};

export const dropBeforeOf = (data: Data, column: Column) => {
  const { drop, dragging } = data.model;
  return drop === null ||
    drop.column !== column ||
    dragging === null ||
    isStill(shownOf(data), { id: dragging, ...drop })
    ? undefined
    : drop.before;
};

export const columnOf = Schema.decodeUnknownSync(Column);

export const columnPropsOf = (data: Data, key: string) => {
  const column = columnOf(key);
  const before = dropBeforeOf(data, column);
  return {
    cards: shownOf(data).filter((card) => card.column === column),
    dragging: data.model.dragging,
    showsDrop: before !== undefined,
    dropBefore: before ?? null,
  };
};

const isGone = (cause: Cause.Cause<unknown>) => {
  const error = Cause.squash(cause);
  return (
    typeof error === 'object' &&
    error !== null &&
    '_tag' in error &&
    error._tag === 'CardNotFound'
  );
};

export const failedText = (
  exit: Exit.Exit<unknown, unknown>,
  failed: string,
): string | null => {
  if (Exit.isSuccess(exit)) return null;
  return isGone(exit.cause)
    ? 'That card is gone: it was deleted, maybe on another device.'
    : failed;
};
