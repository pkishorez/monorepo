import { expect, it } from 'vitest';
import type { BrowserAct } from '../../../../../../replica/index.js';
import { joined } from '../shared/index.js';

const moved = (x: number): BrowserAct => ({ _tag: 'Moved', x, y: 0 });
const scrolled = (y: number): BrowserAct => ({ _tag: 'Scrolled', x: 1, y });
const TYPED: BrowserAct = { _tag: 'KeyPressed', key: 'a' };

const all = (...acts: ReadonlyArray<BrowserAct>) =>
  acts.reduce<ReadonlyArray<BrowserAct>>(joined, []);

it('keeps only the last of moves in a row, and adds scrolls up', () => {
  expect(all(moved(1), moved(2), moved(3))).toEqual([moved(3)]);
  expect(all(scrolled(5), scrolled(7))).toEqual([
    { _tag: 'Scrolled', x: 2, y: 12 },
  ]);
});

it('never moves anything past a key or a click', () => {
  expect(all(moved(1), TYPED, moved(2), TYPED, TYPED)).toEqual([
    moved(1),
    TYPED,
    moved(2),
    TYPED,
    TYPED,
  ]);
});
