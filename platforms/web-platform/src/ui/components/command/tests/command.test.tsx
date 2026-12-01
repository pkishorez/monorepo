// @vitest-environment jsdom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  Command,
  CommandDialog,
  CommandEmpty,
  CommandGroup,
  CommandGroupLabel,
  CommandInput,
  CommandItem,
  CommandList,
  CommandSeparator,
  CommandShortcut,
} from '../index.ts';
import type { CommandProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Command draws UI SDK's command menu in the tokens: a search row with
 * its icon over a list of the rows every list shares, a shortcut as a
 * Kbd, and an app's class last. A CommandDialog holds one in a Dialog,
 * named for screen readers, on the dialog's own surface.
 */

window.matchMedia ??= (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;
Element.prototype.getAnimations ??= () => [];
Element.prototype.scrollIntoView ??= () => {};
const Watcher = class {
  observe() {}
  unobserve() {}
  disconnect() {}
  takeRecords() {
    return [];
  }
};
Object.assign(globalThis, {
  ResizeObserver: globalThis.ResizeObserver ?? Watcher,
  IntersectionObserver: globalThis.IntersectionObserver ?? Watcher,
});

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const commands = (
  <>
    <CommandInput aria-label="Search commands" />
    <CommandEmpty>No command matches.</CommandEmpty>
    <CommandList>
      <CommandGroup>
        <CommandGroupLabel>Files</CommandGroupLabel>
        <CommandItem value="new-file" shortcut="mod+n">
          New file
          <CommandShortcut />
        </CommandItem>
        <CommandItem value="new-folder">New folder</CommandItem>
      </CommandGroup>
      <CommandSeparator />
      <CommandGroup>
        <CommandGroupLabel>Account</CommandGroupLabel>
        <CommandItem value="sign-out">Sign out</CommandItem>
      </CommandGroup>
    </CommandList>
  </>
);

const draw = (
  props: Partial<CommandProps> = {},
  children: ReactNode = commands,
) => {
  act(() => root.render(<Command {...props}>{children}</Command>));
};

const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const items = () => [
  ...document.querySelectorAll<HTMLElement>('[data-slot="command-item"]'),
];
const input = () => slot('command-input') as HTMLInputElement;

const press = (key: string) =>
  act(() => {
    input().dispatchEvent(new KeyboardEvent('keydown', { key, bubbles: true }));
  });

const type = (text: string) => {
  act(() => {
    const field = input();
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.set!.call(field, text);
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

describe('Command', () => {
  it('is a surface like a popup, with the app’s class last', () => {
    draw({ className: 'w-96' });
    const command = slot('command')!;
    expect(command.className).toContain('bg-popover');
    expect(command.className.split(' ').at(-1)).toBe('w-96');
  });

  it('puts the search field in a row after a search icon', () => {
    draw();
    const row = slot('command-input-row')!;
    expect(row.querySelector('svg')?.getAttribute('aria-hidden')).toBe('true');
    expect(row.contains(input())).toBe(true);
    expect(input().className).toContain('text-control');
    expect(input().className).toContain('h-control');
  });

  it('draws each command as the row every list shares', () => {
    draw();
    expect(items()).toHaveLength(3);
    expect(items()[0]!.className).toContain('min-h-item');
    expect(items()[0]!.className).toContain('data-highlighted:bg-foreground/5');
  });

  it('draws a shortcut as a Kbd, only where a keyboard is likely', () => {
    draw();
    const shortcut = items()[0]!.querySelector('kbd');
    expect(shortcut?.className).toContain('text-caption');
    expect(shortcut?.className.split(' ')).toEqual(
      expect.arrayContaining(['hidden', 'pointer-fine:inline-flex']),
    );
  });

  it('narrows the list as someone types, and says when nothing matches', async () => {
    draw();
    expect(slot('command-empty')?.hasAttribute('data-empty')).toBe(false);
    expect(slot('command-empty')?.className.split(' ')).toContain('hidden');
    type('fold');
    const shown = items().filter((item) => !item.hidden);
    expect(shown.map((item) => item.textContent)).toEqual(['New folder']);
    type('zzzz');
    await act(() => new Promise((done) => setTimeout(done, 20)));
    expect(slot('command-empty')?.hasAttribute('data-empty')).toBe(true);
    expect(slot('command-empty')?.textContent).toBe('No command matches.');
  });

  it('highlights the first command, so Enter runs it at once', async () => {
    const onAction = vi.fn();
    draw({ onAction });
    await act(() => new Promise((done) => setTimeout(done, 20)));
    expect(items()[0]!.hasAttribute('data-highlighted')).toBe(true);
    press('Enter');
    expect(onAction).toHaveBeenCalledWith('new-file', expect.anything());
  });

  it('moves the highlight with the arrow keys', async () => {
    const onAction = vi.fn();
    draw({ onAction });
    await act(() => new Promise((done) => setTimeout(done, 20)));
    press('ArrowDown');
    press('Enter');
    expect(onAction).toHaveBeenCalledWith('new-folder', expect.anything());
  });

  it('waits for the arrow keys with autoHighlight off', () => {
    draw({ autoHighlight: false });
    expect(items().some((item) => item.hasAttribute('data-highlighted'))).toBe(
      false,
    );
  });
});

describe('CommandDialog', () => {
  const pointer = (fine: boolean) => {
    window.matchMedia = (query: string) =>
      ({
        matches: query.includes('pointer: fine') ? fine : false,
        media: query,
        addEventListener: () => {},
        removeEventListener: () => {},
      }) as unknown as MediaQueryList;
  };

  const palette = (isOpen: boolean) => (
    <CommandDialog open={isOpen} title="Search docs" description="Find a page.">
      <Command>{commands}</Command>
    </CommandDialog>
  );

  // Closed first, then opened, as an app opens it.
  const open = async () => {
    act(() => root.render(palette(false)));
    act(() => root.render(palette(true)));
    await act(() => new Promise((done) => setTimeout(done, 50)));
  };

  it('holds a command in a dialog, named for screen readers', async () => {
    pointer(true);
    await open();
    const title = document.querySelector('[data-slot="dialog-title"]');
    expect(title?.textContent).toBe('Search docs');
    expect(title?.className).toContain('sr-only');
    const content = slot('dialog-content')!;
    expect(content.className).toContain('p-0');
    expect(content.className).toContain('mt-[12dvh]');
    expect(content.contains(slot('command'))).toBe(true);
  });

  // jsdom can't keep focus inside UI SDK's dialog, so this records the
  // first element UI SDK is told to focus as it opens.
  const firstFocused = async () => {
    const focused: Array<HTMLElement> = [];
    const focus = vi
      .spyOn(HTMLElement.prototype, 'focus')
      .mockImplementation(function (this: HTMLElement) {
        focused.push(this);
      });
    await open();
    focus.mockRestore();
    return focused[0];
  };

  it('focuses the search field under a mouse, to type at once', async () => {
    pointer(true);
    expect(await firstFocused()).toBe(input());
  });

  it('focuses the dialog itself on touch, so no keyboard rises', async () => {
    pointer(false);
    expect(await firstFocused()).toBe(slot('dialog-content'));
  });

  it('lets a finger move the list and nothing behind it', async () => {
    pointer(false);
    await open();
    expect(slot('dialog-content')!.className.split(' ')).toContain(
      'touch-none',
    );
    expect(slot('command-list')!.className.split(' ')).toContain('touch-pan-y');
  });
});
