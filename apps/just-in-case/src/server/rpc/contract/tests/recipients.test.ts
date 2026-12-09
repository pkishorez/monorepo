import { describe, expect, it } from 'vitest';
import { isEmail, recipientsOf } from '../index.ts';

describe('who a letter is shared with', () => {
  it('takes an email in any case, with spaces around it', () => {
    expect(isEmail('  Grace@Kestack.Test ')).toBe(true);
  });

  it('refuses what is not an email', () => {
    expect(isEmail('grace')).toBe(false);
    expect(isEmail('grace@home')).toBe(false);
  });

  it('keeps each person once, lowercased, never the author', () => {
    expect(
      recipientsOf(
        ['Grace@kestack.test', 'grace@kestack.test ', 'ada@kestack.test', 'x'],
        'ADA@kestack.test',
      ),
    ).toEqual(['grace@kestack.test']);
  });
});
