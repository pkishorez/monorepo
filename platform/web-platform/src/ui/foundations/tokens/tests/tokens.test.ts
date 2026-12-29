import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  THEMES,
  THEME_DEFINITIONS,
  TOKENS,
  renderTokensCss,
} from '../index.ts';

const onDisk = () =>
  readFileSync(new URL('../tokens.css', import.meta.url), 'utf8');

describe('tokens', () => {
  it('tokens.css is generated from the TypeScript; run `pnpm generate` when this fails', () => {
    expect(onDisk()).toBe(renderTokensCss());
  });

  it('lists each token and names each theme once', () => {
    expect(new Set(TOKENS).size).toBe(TOKENS.length);
    expect(new Set(THEMES).size).toBe(THEMES.length);
  });

  it('gives every token a value in every theme', () => {
    for (const { name, values } of THEME_DEFINITIONS) {
      expect(Object.keys(values).toSorted(), name).toEqual(TOKENS.toSorted());
      for (const token of TOKENS)
        expect(values[token], `${token} in ${name}`).not.toBe('');
    }
  });
});
