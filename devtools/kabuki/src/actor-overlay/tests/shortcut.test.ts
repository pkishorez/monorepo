import { describe, expect, it } from 'vitest';
import { isPressed, shortcutKeys, widthWithin } from '../shared/index.ts';
import type { Press } from '../shared/index.ts';

const press = (key: string, given: Partial<Press> = {}): Press => ({
  key,
  ctrlKey: false,
  metaKey: false,
  altKey: false,
  shiftKey: false,
  ...given,
});

describe('a shortcut', () => {
  it('opens on Ctrl and / alone', () => {
    const keys = shortcutKeys('ctrl+/')!;
    expect(isPressed(keys, press('/', { ctrlKey: true }))).toBe(true);
    expect(isPressed(keys, press('/'))).toBe(false);
    expect(isPressed(keys, press('/', { metaKey: true }))).toBe(false);
    expect(isPressed(keys, press('/', { ctrlKey: true, shiftKey: true }))).toBe(
      false,
    );
  });

  it('takes Ctrl or ⌘ for mod', () => {
    const keys = shortcutKeys('mod+shift+D')!;
    expect(isPressed(keys, press('d', { metaKey: true, shiftKey: true }))).toBe(
      true,
    );
    expect(isPressed(keys, press('D', { ctrlKey: true, shiftKey: true }))).toBe(
      true,
    );
  });

  it('reads a plus as the key itself', () => {
    expect(shortcutKeys('ctrl++')).toMatchObject({ key: '+', ctrl: true });
  });

  it('is nothing when a part is not a key it knows', () => {
    expect(shortcutKeys('hyper+/')).toBeNull();
    expect(shortcutKeys('')).toBeNull();
  });
});

describe('the column', () => {
  it('stays between its narrowest and what the window holds', () => {
    expect(widthWithin(100)).toBe(320);
    expect(widthWithin(500.4)).toBe(500);
    expect(widthWithin(2000, 1200)).toBe(1200);
    expect(widthWithin(600, 200)).toBe(320);
  });
});
