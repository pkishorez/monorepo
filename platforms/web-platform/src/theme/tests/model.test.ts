import { describe, expect, it } from 'vitest';
import { themeFromCookies } from '../model/index.ts';

describe('themeFromCookies', () => {
  it('is dark when the cookie is missing or names no theme', () => {
    expect(themeFromCookies(undefined)).toBe('dark');
    expect(themeFromCookies('kui-theme=system')).toBe('dark');
  });

  it('finds the theme among other cookies', () => {
    expect(themeFromCookies('session=abc; kui-theme=light; flag=1')).toBe(
      'light',
    );
    expect(themeFromCookies('kui-theme=paper')).toBe('paper');
  });

  it('falls back to the theme it is given', () => {
    expect(themeFromCookies('', 'light')).toBe('light');
  });
});
