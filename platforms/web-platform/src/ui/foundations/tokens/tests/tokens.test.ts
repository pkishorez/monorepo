import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  THEMES,
  THEME_DEFINITIONS,
  TOKENS,
  renderTokensCss,
} from '../index.ts';

/*
 * The TypeScript is the source and `tokens.css` is made from it: the file
 * on disk is exactly what it renders, every theme gives every token a
 * value, and no two themes share a name.
 */

const onDisk = () =>
  readFileSync(new URL('../tokens.css', import.meta.url), 'utf8');

describe('tokens', () => {
  it('tokens.css is generated from the TypeScript; run `pnpm generate` when this fails', () => {
    expect(onDisk()).toBe(renderTokensCss());
  });

  it('lists each token once', () => {
    expect(new Set(TOKENS).size).toBe(TOKENS.length);
  });

  it.each(THEME_DEFINITIONS)(
    'the $name theme gives every token a value',
    (theme) => {
      expect(Object.keys(theme.values).sort()).toEqual([...TOKENS].sort());
      for (const token of TOKENS) expect(theme.values[token]).not.toBe('');
    },
  );

  it('names each theme once', () => {
    expect(new Set(THEMES).size).toBe(THEMES.length);
  });
});
