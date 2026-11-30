import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { THEME_DEFINITIONS } from '../../tokens/index.ts';
import { ELEVATIONS, renderDepthCss } from '../index.ts';

/*
 * The TypeScript is the source and `depth.css` is made from it. Every
 * elevation has a value in both schemes, and the dark one is a ring: a
 * shadow on a dark page is lost.
 */

const onDisk = () =>
  readFileSync(new URL('../depth.css', import.meta.url), 'utf8');

describe('depth', () => {
  it('depth.css is generated from the TypeScript; run `pnpm generate` when this fails', () => {
    expect(onDisk()).toBe(renderDepthCss());
  });

  it('gives each elevation a utility and both schemes a value', () => {
    const css = renderDepthCss();
    const flat = css.replace(/:\s+/g, ': ').replace(/,\s+/g, ', ');
    for (const { name, light, dark } of ELEVATIONS) {
      expect(css).toContain(`@utility shadow-${name} {`);
      expect(flat).toContain(`--elevation-${name}: ${light};`);
      expect(flat).toContain(`--elevation-${name}: ${dark};`);
    }
  });

  it('makes every dark theme a ring of light, never a shadow', () => {
    for (const { dark } of ELEVATIONS) expect(dark).toMatch(/oklch\(1 0 0 /);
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
