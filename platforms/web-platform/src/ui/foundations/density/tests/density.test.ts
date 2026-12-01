import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { CONTROL_TEXT, SIZES, cn, renderDensityCss } from '../../index.ts';

/*
 * The TypeScript is the source and `density.css` is made from it. The
 * sizes keep the rule they were chosen by: on touch a control is 44px
 * (a small one 40px, and nothing pressed under 28px), under a mouse
 * shadcn's 36px and 32px, never larger than on touch and never under
 * 24px. Control text is 16px on touch, so iOS doesn't zoom, and 14px
 * under a mouse.
 */

const onDisk = () =>
  readFileSync(new URL('../density.css', import.meta.url), 'utf8');

const size = (name: string) => SIZES.find((each) => each.name === name)!;

describe('density', () => {
  it('density.css is generated from the TypeScript; run `pnpm generate` when this fails', () => {
    expect(onDisk()).toBe(renderDensityCss());
  });

  it('names each size once', () => {
    const names = SIZES.map((each) => each.name);
    expect(new Set(names).size).toBe(names.length);
  });

  it('holds the table: 44 to 36, 40 to 32, 28, rows 44 to 36 and 56 to 48', () => {
    const table = Object.fromEntries(
      SIZES.map((each) => [each.name, [each.touch, each.mouse]]),
    );
    expect(table).toEqual({
      control: [44, 36],
      'control-sm': [40, 32],
      'control-xs': [28, 28],
      item: [44, 32],
      row: [44, 36],
      'row-2': [56, 48],
    });
  });

  it('only tightens under a mouse, and never below a 24px hit area', () => {
    for (const each of SIZES) {
      expect(each.mouse).toBeLessThanOrEqual(each.touch);
      expect(each.mouse).toBeGreaterThanOrEqual(24);
    }
  });

  it('keeps a whole thumb’s target for what a row or a popup holds', () => {
    for (const name of ['control', 'item', 'row'])
      expect(size(name).touch).toBeGreaterThanOrEqual(44);
  });

  it('sets control text at 16px on touch and 14px under a mouse', () => {
    expect(CONTROL_TEXT.touch.size).toBe(16);
    expect(CONTROL_TEXT.mouse.size).toBe(14);
  });

  it('switches by the pointer, never by the width', () => {
    expect(onDisk()).toContain('@media (pointer: fine)');
    expect(onDisk()).not.toMatch(/min-width|max-width/);
  });

  it('lets cn treat a size as a length and control text as a size', () => {
    expect(cn('h-control', 'h-11')).toBe('h-11');
    expect(cn('min-h-row', 'min-h-row-2')).toBe('min-h-row-2');
    expect(cn('text-control', 'text-foreground')).toBe(
      'text-control text-foreground',
    );
    expect(cn('text-control', 'text-label')).toBe('text-label');
  });
});
