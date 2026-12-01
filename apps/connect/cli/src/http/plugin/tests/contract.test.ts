import { describe, expect, it } from 'vitest';
import { sameSecret } from '../contract/index.js';

describe('sameSecret', () => {
  it('takes only the very secret it holds', () => {
    expect(sameSecret('a-token', 'a-token')).toBe(true);
    expect(sameSecret('a-tokem', 'a-token')).toBe(false);
    expect(sameSecret('a-token-longer', 'a-token')).toBe(false);
    expect(sameSecret('a-tok', 'a-token')).toBe(false);
    expect(sameSecret('', 'a-token')).toBe(false);
    expect(sameSecret('ä-token', 'a-token')).toBe(false);
  });
});
