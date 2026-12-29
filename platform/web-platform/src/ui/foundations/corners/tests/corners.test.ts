import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { THEME_DEFINITIONS } from '../../tokens/index.ts';
import { CORNERS, INSET_FLOOR_PX, renderCornersCss } from '../index.ts';

const onDisk = () =>
  readFileSync(new URL('../corners.css', import.meta.url), 'utf8');

const px = (rem: string) => parseFloat(rem) * 16;

describe('corners', () => {
  it('corners.css is generated from the TypeScript; run `pnpm generate` when this fails', () => {
    expect(onDisk()).toBe(renderCornersCss());
  });

  it('keeps every nested corner concentric with what holds it, in every theme', () => {
    for (const theme of THEME_DEFINITIONS) {
      const r = px(theme.values.radius);
      for (const corner of CORNERS) {
        if (!('inside' in corner)) continue;
        const outer = CORNERS.find((c) => c.name === corner.inside.role)!;
        const expected = Math.max(
          outer.px(r) - corner.inside.gap,
          INSET_FLOOR_PX,
        );
        expect(corner.px(r), `${corner.name} in ${theme.name}`).toBe(expected);
      }
    }
  });
});
