import { describe, expect, it } from 'vitest';
import {
  AHEAD,
  emptyPools,
  fetched,
  KEPT,
  opened,
  pageIn,
} from '../capabilities/tails/real/pools.ts';

describe('the kept last pages', () => {
  it('keeps the last opened Sessions, the oldest leaving first', () => {
    let pools = emptyPools<string>();
    for (let at = 0; at <= KEPT; at++)
      pools = opened(pools, `s${at}`, `p${at}`);
    expect(pageIn(pools, 's0')).toBeNull();
    expect(pageIn(pools, `s${KEPT}`)).toBe(`p${KEPT}`);
    pools = opened(pools, 's1', 'again');
    pools = opened(pools, 'new', 'p');
    expect(pageIn(pools, 's1')).toBe('again');
    expect(pageIn(pools, 's2')).toBeNull();
  });

  it('never lets pages fetched ahead push out an opened one', () => {
    let pools = opened(emptyPools<string>(), 'open', 'kept');
    for (let at = 0; at < AHEAD * 3; at++)
      pools = fetched(pools, `row${at}`, `p${at}`);
    expect(pageIn(pools, 'open')).toBe('kept');
    expect(pageIn(pools, 'row0')).toBeNull();
    expect(pools.ahead.size).toBe(AHEAD);
  });

  it('moves a page fetched ahead to the opened ones once opened', () => {
    let pools = fetched(emptyPools<string>(), 'row', 'ahead');
    pools = opened(pools, 'row', 'ahead');
    expect(pools.ahead.has('row')).toBe(false);
    expect(pageIn(pools, 'row')).toBe('ahead');
  });
});
