import { Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { olderThan, SemVer } from '../index.js';

describe('a version', () => {
  it('is older than a newer one', () => {
    expect(olderThan('0.0.6', '0.0.7')).toBe(true);
    expect(olderThan('0.1.0', '0.0.7')).toBe(false);
    expect(olderThan('0.0.7', '0.0.7')).toBe(false);
    expect(olderThan('0.0.7-next.1', '0.0.7')).toBe(true);
  });

  it('is a SemVer such as 0.12.0', () => {
    expect(Schema.is(SemVer)('0.12.0')).toBe(true);
    expect(Schema.is(SemVer)('latest')).toBe(false);
  });
});
