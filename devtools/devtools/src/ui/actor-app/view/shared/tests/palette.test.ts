import { describe, expect, it } from 'vitest';
import { paletteKeyOf } from '../palette.js';

const press = (
  key: string,
  keys: Partial<Record<'ctrlKey' | 'metaKey' | 'altKey', boolean>> = {},
) => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  ...keys,
});

describe('paletteKeyOf', () => {
  it('moves with the arrows and with Ctrl+N and Ctrl+P', () => {
    expect(paletteKeyOf(press('ArrowDown'), false)).toBe('down');
    expect(paletteKeyOf(press('n', { ctrlKey: true }), false)).toBe('down');
    expect(paletteKeyOf(press('ArrowUp'), false)).toBe('up');
    expect(paletteKeyOf(press('p', { ctrlKey: true }), false)).toBe('up');
    expect(paletteKeyOf(press('n'), false)).toBeNull();
    expect(
      paletteKeyOf(press('n', { metaKey: true, ctrlKey: true }), false),
    ).toBeNull();
  });

  it('chooses with Enter, and opens with Cmd or Ctrl+Enter', () => {
    expect(paletteKeyOf(press('Enter'), false)).toBe('choose');
    expect(paletteKeyOf(press('Enter', { metaKey: true }), false)).toBe('open');
    expect(paletteKeyOf(press('Enter', { ctrlKey: true }), false)).toBe('open');
  });

  it('goes back with Backspace only when the filter is empty', () => {
    expect(paletteKeyOf(press('Backspace'), true)).toBe('back');
    expect(paletteKeyOf(press('Backspace'), false)).toBeNull();
  });
});
