import { describe, expect, it } from 'vitest';
import type { Card, Column } from '../../plugin.ts';
import { arranged, isStill, neighbours, shortened } from '../moves.ts';

const card = (id: string, column: Column, rank: number): Card => ({
  id,
  title: id,
  column,
  rank,
  createdAt: 0,
  updatedAt: 0,
});

const cards = [
  card('a', 'todo', 1),
  card('b', 'todo', 2),
  card('c', 'doing', 1),
];

const where = (list: ReadonlyArray<Card>) =>
  list.map(({ id, column }) => `${column}:${id}`);

describe('arranged', () => {
  it('shows a card above the one named, in its new column', () => {
    expect(
      where(arranged(cards, { id: 'b', column: 'doing', before: 'c' })),
    ).toEqual(['todo:a', 'doing:b', 'doing:c']);
  });

  it('shows a card at the end of its column when no card, or a card elsewhere, is named', () => {
    expect(
      where(arranged(cards, { id: 'a', column: 'todo', before: null })),
    ).toEqual(['todo:b', 'doing:c', 'todo:a']);
    expect(
      where(arranged(cards, { id: 'a', column: 'done', before: 'c' })),
    ).toEqual(['todo:b', 'doing:c', 'done:a']);
  });

  it('leaves the cards as they are for a card moved onto itself, or one it does not have', () => {
    expect(arranged(cards, { id: 'a', column: 'done', before: 'a' })).toBe(
      cards,
    );
    expect(arranged(cards, { id: 'x', column: 'done', before: null })).toBe(
      cards,
    );
  });
});

describe('isStill', () => {
  it('knows a move that would leave a card where it is', () => {
    expect(isStill(cards, { id: 'a', column: 'todo', before: 'b' })).toBe(true);
    expect(isStill(cards, { id: 'b', column: 'todo', before: null })).toBe(
      true,
    );
    expect(isStill(cards, { id: 'b', column: 'todo', before: 'b' })).toBe(true);
    expect(isStill(cards, { id: 'a', column: 'todo', before: null })).toBe(
      false,
    );
    expect(isStill(cards, { id: 'b', column: 'doing', before: null })).toBe(
      false,
    );
  });
});

describe('neighbours', () => {
  it('gives the columns either side, or null at an edge', () => {
    expect(neighbours('todo')).toEqual({ previous: null, next: 'doing' });
    expect(neighbours('doing')).toEqual({ previous: 'todo', next: 'done' });
    expect(neighbours('done')).toEqual({ previous: 'doing', next: null });
  });
});

describe('shortened', () => {
  it('cuts a long title to fit, with an ellipsis', () => {
    expect(shortened('short', 10)).toBe('short');
    expect(shortened('a long title here', 8)).toBe('a long…');
  });
});
