import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { THEME_DEFINITIONS } from '../../tokens/index.ts';
import { ELEVATIONS, renderDepthCss } from '../index.ts';

const onDisk = () =>
  readFileSync(new URL('../depth.css', import.meta.url), 'utf8');

describe('depth', () => {
  it('depth.css is generated from the TypeScript; run `pnpm generate` when this fails', () => {
    expect(onDisk()).toBe(renderDepthCss());
  });

  it('gives every dark theme an edge of light and a shadow', () => {
    for (const { name, dark } of ELEVATIONS) {
      expect(dark, name).toMatch(/oklch\(1 0 0 /);
      expect(dark, name).toMatch(/oklch\(0 0 0 /);
    }
    const css = renderDepthCss();
    for (const theme of THEME_DEFINITIONS.filter((t) => t.scheme === 'dark'))
      expect(css).toContain(`[data-ui-theme='${theme.name}']`);
  });

  it('halves the hairline on a dense screen', () => {
    expect(renderDepthCss()).toMatch(
      /@media \(min-resolution: 2dppx\) \{\s+\[data-ui-theme\] \{\s+--hairline: 0\.5px;/,
    );
  });
});
