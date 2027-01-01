import { describe, expect, it } from 'vitest';
import { isPressed, shortcutKeys } from '../shared/index.ts';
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

  it('reads a plus as the key itself, and nothing from a key it does not know', () => {
    expect(shortcutKeys('ctrl++')).toMatchObject({ key: '+', ctrl: true });
    expect(shortcutKeys('hyper+/')).toBeNull();
    expect(shortcutKeys('')).toBeNull();
  });
});
