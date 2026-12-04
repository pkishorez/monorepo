import { describe, expect, it } from 'vitest';
import {
  CLOSEST,
  placeIn,
  rankAfter,
  rankBetween,
  renumbered,
  STEP,
} from '../logic/operations/rank.ts';
import type { Ranked } from '../logic/shared/index.ts';

const column = (...ranks: ReadonlyArray<number>): ReadonlyArray<Ranked> =>
  ranks.map((rank, index) => ({ id: `c${index + 1}`, rank }));

const order = (cards: ReadonlyArray<Ranked>, writes: ReadonlyArray<Ranked>) => {
  const written = new Map(writes.map((card) => [card.id, card.rank]));
  const all = [
    ...cards.map((card) => ({
      ...card,
      rank: written.get(card.id) ?? card.rank,
    })),
    ...writes.filter((write) => !cards.some((card) => card.id === write.id)),
  ];
  return all.sort((a, b) => a.rank - b.rank).map((card) => card.id);
};

describe('rankBetween', () => {
  it('starts an empty column at one step', () => {
    expect(rankBetween(null, null)).toBe(STEP);
  });

  it('goes a step past the last card, or a step before the first', () => {
    expect(rankBetween(STEP, null)).toBe(2 * STEP);
    expect(rankAfter(3 * STEP)).toBe(4 * STEP);
    expect(rankBetween(null, STEP)).toBe(0);
  });

  it('halves the gap between two neighbours', () => {
    expect(rankBetween(STEP, 2 * STEP)).toBe(1.5 * STEP);
  });

  it('gives up when the neighbours are too close to fit between', () => {
    expect(rankBetween(1, 1 + CLOSEST)).toBeNull();
    expect(rankBetween(1, 1)).toBeNull();
  });

  it('fits about ten cards into one step before it gives up', () => {
    let below = 2 * STEP;
    let fitted = 0;
    while (true) {
      const rank = rankBetween(STEP, below);
      if (rank === null) break;
      below = rank;
      fitted += 1;
    }
    expect(fitted).toBeGreaterThanOrEqual(10);
  });
});

describe('renumbered', () => {
  it('spaces cards a step apart, in the order given', () => {
    expect(renumbered(['a', 'b', 'c'])).toEqual([
      { id: 'a', rank: STEP },
      { id: 'b', rank: 2 * STEP },
      { id: 'c', rank: 3 * STEP },
    ]);
  });
});

describe('placeIn', () => {
  const three = column(STEP, 2 * STEP, 3 * STEP);

  it('puts a card from elsewhere at the end, or above the card named', () => {
    expect(placeIn(three, 'x', null)).toEqual([{ id: 'x', rank: 4 * STEP }]);
    expect(placeIn(three, 'x', 'c1')).toEqual([{ id: 'x', rank: 0 }]);
    expect(placeIn(three, 'x', 'c3')).toEqual([{ id: 'x', rank: 2.5 * STEP }]);
  });

  it('puts a card at the end when the card named is not in the column', () => {
    expect(placeIn(three, 'x', 'gone')).toEqual([{ id: 'x', rank: 4 * STEP }]);
  });

  it('moves a card within its column, up and down', () => {
    expect(order(three, placeIn(three, 'c3', 'c1'))).toEqual([
      'c3',
      'c1',
      'c2',
    ]);
    expect(order(three, placeIn(three, 'c1', null))).toEqual([
      'c2',
      'c3',
      'c1',
    ]);
    expect(order(three, placeIn(three, 'c1', 'c3'))).toEqual([
      'c2',
      'c1',
      'c3',
    ]);
  });

  it('writes nothing when the card is already where it would go', () => {
    expect(placeIn(three, 'c2', 'c3')).toEqual([]);
    expect(placeIn(three, 'c3', null)).toEqual([]);
    expect(placeIn(three, 'c2', 'c2')).toEqual([]);
  });

  it('renumbers the column when the neighbours are too close', () => {
    const tight = column(1, 1 + CLOSEST, 5);
    const writes = placeIn(tight, 'x', 'c2');
    expect(order(tight, writes)).toEqual(['c1', 'x', 'c2', 'c3']);
    expect(writes).toEqual([
      { id: 'c1', rank: STEP },
      { id: 'x', rank: 2 * STEP },
      { id: 'c2', rank: 3 * STEP },
      { id: 'c3', rank: 4 * STEP },
    ]);
  });

  it('leaves out of a renumbering the cards whose rank stays', () => {
    const tight = column(STEP, 2 * STEP, 2 * STEP, 9 * STEP);
    const writes = placeIn(tight, 'c4', 'c3');
    expect(order(tight, writes)).toEqual(['c1', 'c2', 'c4', 'c3']);
    expect(writes.map((card) => card.id)).toEqual(['c4', 'c3']);
  });
});
