// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../../button/index.ts';
import {
  Dialog,
  DialogActions,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../index.ts';
import type { DialogProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Dialog draws UI SDK's dialog in the tokens: a box in the middle of the
 * screen with a dim behind it, named by its title, its buttons in a row
 * that stacks on a narrow screen. The page here claims to be a phone, so
 * the dialog is shown to stay a box there unless `phone="drawer"` asks
 * for a drawer, when it is a sheet from the bottom moved by pointer.
 * Either way it is off limits to any Gesture Zone around it.
 */

// What jsdom lacks and UI SDK asks for: media queries, answered as a
// phone would, animations, of which none run, scrolling, and watching
// sizes and what is in view.
window.matchMedia ??= (query: string) =>
  ({
    matches: /pointer: coarse|max-width/.test(query),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;
Element.prototype.getAnimations ??= () => [];
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.animate ??= () =>
  ({
    finished: Promise.resolve(),
    cancel: () => {},
    finish: () => {},
    commitStyles: () => {},
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as Animation;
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

const draw = (props: Partial<DialogProps> = {}) =>
  act(() =>
    root.render(
      <Dialog {...props}>
        <DialogTrigger render={<Button variant="secondary" />}>
          Edit profile
        </DialogTrigger>
        <DialogContent className="max-w-lg">
          <DialogTitle>Edit profile</DialogTitle>
          <DialogDescription>Shown to people you share with.</DialogDescription>
          <DialogActions>
            <DialogClose render={<Button variant="secondary" />}>
              Cancel
            </DialogClose>
            <DialogClose render={<Button />}>Save changes</DialogClose>
          </DialogActions>
        </DialogContent>
      </Dialog>,
    ),
  );

const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="${name}"]`);

const classes = (element: Element | null) =>
  element?.className.split(' ') ?? [];

describe('Dialog', () => {
  it('is a box in the middle of the screen, on a phone too', () => {
    draw({ defaultOpen: true });
    const content = slot('dialog-content');
    expect(content?.getAttribute('data-presentation')).toBe('dialog');
    expect(classes(content)).toContain('m-auto');
    expect(classes(content)).toContain('rounded-2xl');
    expect(classes(content)).toContain('bg-popover');
  });

  it('hangs from the top of a phone when asked to, as tall as what it holds', () => {
    draw({ defaultOpen: true, phone: 'top' });
    const content = slot('dialog-content');
    expect(content?.getAttribute('data-presentation')).toBe('dialog');
    expect(classes(content)).toEqual(
      expect.arrayContaining([
        'max-sm:pointer-coarse:bottom-auto',
        'max-sm:pointer-coarse:my-0',
        'max-sm:pointer-coarse:data-typing:max-h-[calc(56svh-max(1rem,var(--safe-top,env(safe-area-inset-top))))]',
        'overflow-y-auto',
      ]),
    );
    expect(content?.hasAttribute('data-typing')).toBe(false);
  });

  describe('while it is typed in', () => {
    const opened = () => {
      act(() =>
        root.render(
          <Dialog defaultOpen phone="top">
            <DialogContent initialFocus="input">
              <DialogTitle>Edit profile</DialogTitle>
              <button type="button">Pick</button>
              <label>
                Name <input />
              </label>
              <input type="checkbox" />
            </DialogContent>
          </Dialog>,
        ),
      );
      return slot('dialog-content')!;
    };
    const press = (target: Element) =>
      act(
        () =>
          void target.dispatchEvent(
            new MouseEvent('mousedown', { bubbles: true }),
          ),
      );

    it('opens at its full height, with no field in focus, on a touch screen', async () => {
      const box = opened();
      await act(() => new Promise((next) => setTimeout(next, 50)));
      expect(box.hasAttribute('data-typing')).toBe(false);
      expect(document.activeElement?.tagName).not.toBe('INPUT');
    });

    it('keeps above the keyboard from the press, before the focus it brings', () => {
      const box = opened();
      const field = box.querySelector('input')!;
      press(field);
      expect(box.hasAttribute('data-typing')).toBe(true);
      expect(document.activeElement).not.toBe(field);
    });

    it('is ready for a press on the label too, and not for a button', () => {
      const box = opened();
      press(box.querySelector('button')!);
      press(box.querySelector('input[type=checkbox]')!);
      expect(box.hasAttribute('data-typing')).toBe(false);
      press(box.querySelector('label')!);
      expect(box.hasAttribute('data-typing')).toBe(true);
    });

    it('grows back a moment after the field is left, never under the press that left it', () => {
      const box = opened();
      const field = box.querySelector('input')!;
      vi.useFakeTimers();
      act(
        () =>
          void field.dispatchEvent(
            new FocusEvent('focusin', { bubbles: true }),
          ),
      );
      expect(box.hasAttribute('data-typing')).toBe(true);
      act(
        () =>
          void field.dispatchEvent(
            new FocusEvent('focusout', { bubbles: true }),
          ),
      );
      expect(box.hasAttribute('data-typing')).toBe(true);
      act(() => vi.runAllTimers());
      expect(box.hasAttribute('data-typing')).toBe(false);
      vi.useRealTimers();
    });
  });

  it('dims the page behind it', () => {
    draw({ defaultOpen: true });
    // Black at 50% as an image, never a background color: iOS Safari
    // paints its bars solid from a fixed element's background color.
    expect(classes(slot('dialog-backdrop'))).toEqual(
      expect.arrayContaining([
        'bg-transparent',
        'bg-[linear-gradient(oklch(0_0_0/0.5),oklch(0_0_0/0.5))]',
        'backdrop-blur-[6px]',
      ]),
    );
    // Clear and sharp as it comes in and as it leaves.
    expect(classes(slot('dialog-backdrop'))).toEqual(
      expect.arrayContaining([
        'data-starting-style:opacity-0',
        'data-starting-style:backdrop-blur-[0px]',
        'data-ending-style:backdrop-blur-[0px]',
      ]),
    );
  });

  it('is named by its title and described by its description', () => {
    draw({ defaultOpen: true });
    const content = slot('dialog-content');
    const title = slot('dialog-title');
    expect(title?.textContent).toBe('Edit profile');
    expect(classes(title)).toContain('text-lede');
    expect(content?.getAttribute('aria-labelledby')).toBe(title?.id);
    expect(content?.getAttribute('aria-describedby')).toBe(
      slot('dialog-description')?.id,
    );
  });

  it('lets an app’s class win over its own', () => {
    draw({ defaultOpen: true });
    expect(classes(slot('dialog-content'))).toContain('max-w-lg');
    expect(classes(slot('dialog-content'))).not.toContain('max-w-md');
  });

  it('stacks its buttons on a narrow screen, the primary one last', () => {
    draw({ defaultOpen: true });
    const actions = slot('dialog-actions');
    expect(classes(actions)).toContain('flex-col');
    expect(classes(actions)).toContain('sm:flex-row');
    expect(actions?.lastElementChild?.textContent).toBe('Save changes');
  });

  it('opens from its trigger, drawn as the Button it is rendered as', () => {
    draw();
    expect(slot('dialog-content')).toBeNull();
    const trigger = document.querySelector<HTMLElement>(
      'button[aria-haspopup]',
    );
    expect(classes(trigger)).toContain('rounded-lg');
    act(() => trigger?.click());
    expect(slot('dialog-content')).not.toBeNull();
  });

  it('has no bar at its top while it is a box', () => {
    draw({ defaultOpen: true });
    expect(slot('dialog-grip')).toBeNull();
  });

  it('is a sheet from the bottom on a phone when asked to be a drawer', () => {
    draw({ phone: 'drawer', defaultOpen: true });
    expect(slot('dialog-content')).toBeNull();
    const sheet = slot('drawer-content');
    expect(sheet?.getAttribute('data-side')).toBe('bottom');
    expect(classes(sheet)).toContain('rounded-t-2xl');
    expect(classes(sheet)).toContain('max-w-lg');
    expect(sheet?.firstElementChild).toBe(slot('dialog-grip'));
    expect(slot('dialog-grip')?.getAttribute('aria-hidden')).toBe('true');
    expect(slot('drawer-title')?.textContent).toBe('Edit profile');
    expect(classes(slot('dialog-actions'))).toContain('flex-col');
  });

  it('moves its sheet by pointer, so letting go decides', () => {
    draw({ phone: 'drawer', defaultOpen: true });
    expect(slot('drawer-content')?.getAttribute('data-driver')).toBe('pointer');
  });

  it('runs its sheet’s surface on below it, so a pull past open shows no gap', () => {
    draw({ phone: 'drawer', defaultOpen: true });
    const sheet = slot('drawer-content');
    expect(classes(sheet)).toContain('after:top-[calc(100%-1px)]');
    expect(classes(sheet)).toContain('after:bg-popover');
  });

  it('makes the space over its sheet part of the sheet, where a tap is a press outside', () => {
    const reasons: Array<string> = [];
    draw({
      phone: 'drawer',
      defaultOpen: true,
      onOpenChange: (_open, details) => reasons.push(details.reason),
    });
    const above = document.querySelector<HTMLElement>('[data-above]');
    expect(above?.parentElement).toBe(slot('drawer-content'));
    expect(above?.getAttribute('aria-hidden')).toBe('true');
    expect(classes(above)).toContain('bottom-full');
    expect(classes(above)).toContain('h-dvh');
    act(() => above?.click());
    expect(reasons).toEqual(['outside-press']);
    expect(slot('drawer-content')?.hasAttribute('data-open')).not.toBe(true);
  });

  it('refuses a tap over its sheet, and says so, while it can’t be dismissed', () => {
    const attempts: Array<string> = [];
    draw({
      phone: 'drawer',
      defaultOpen: true,
      dismissible: false,
      onDismissAttempt: (details) => attempts.push(details.reason),
    });
    act(() => document.querySelector<HTMLElement>('[data-above]')?.click());
    expect(attempts).toEqual(['outside-press']);
    expect(slot('drawer-content')?.hasAttribute('data-open')).toBe(true);
  });

  it('keeps no space over a sheet that leaves the page usable', () => {
    draw({ phone: 'drawer', defaultOpen: true, modal: false });
    expect(slot('drawer-content')).not.toBeNull();
    expect(document.querySelector('[data-above]')).toBeNull();
  });

  it('scrolls what its sheet holds inside the sheet', () => {
    draw({ phone: 'drawer', defaultOpen: true });
    const body = slot('dialog-body');
    expect(body?.parentElement).toBe(slot('drawer-content'));
    expect(classes(body)).toContain('overflow-y-auto');
    expect(classes(body)).toContain('min-h-0');
    expect(slot('drawer-title')?.parentElement).toBe(body);
    expect(slot('dialog-actions')?.parentElement).toBe(body);
  });

  it('keeps a touch on its sheet or its dim from any Gesture Zone', () => {
    draw({ phone: 'drawer', defaultOpen: true });
    for (const name of ['dialog-layer', 'drawer-content', 'drawer-backdrop']) {
      expect(slot(name)?.getAttribute('data-zone-gesture')).toBe('disabled');
    }
  });

  it('keeps a touch on it or its dim from any Gesture Zone around it', () => {
    draw({ defaultOpen: true });
    for (const name of ['dialog-layer', 'dialog-content', 'dialog-backdrop']) {
      expect(slot(name)?.getAttribute('data-zone-gesture')).toBe('disabled');
    }
  });
});
