import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Button } from '../../button/index.ts';
import {
  Dialog,
  DialogActions,
  DialogBar,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogTitle,
  DialogTrigger,
} from '../index.ts';
import type { DialogProps } from '../index.ts';
import { closes } from '../sheet.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

window.matchMedia = (query: string) =>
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

const pressOn = (element: Element | null) =>
  act(() => {
    for (const type of ['pointerdown', 'pointerup', 'click']) {
      element?.dispatchEvent(
        new MouseEvent(type, { bubbles: true, cancelable: true, button: 0 }),
      );
    }
  });

const classes = (element: Element | null) =>
  element?.className.split(' ') ?? [];

describe('Dialog', () => {
  it('is a box in the middle of the screen, on a phone too', () => {
    draw({ defaultOpen: true });
    const content = slot('dialog-content');
    expect(content?.getAttribute('data-presentation')).toBe('dialog');
    expect(classes(content)).toContain('m-auto');
    expect(classes(content)).toContain('rounded-sheet');
    expect(classes(content)).toContain('bg-popover');
  });

  it('hangs from the top of a phone when asked to, as tall as what it holds, and keeps to the room over the keyboard', () => {
    draw({ defaultOpen: true, phone: 'top' });
    const content = slot('dialog-content');
    expect(content?.getAttribute('data-presentation')).toBe('dialog');
    expect(classes(content)).toEqual(
      expect.arrayContaining([
        'max-sm:pointer-coarse:bottom-auto',
        'max-sm:pointer-coarse:my-0',
        'max-sm:pointer-coarse:data-typing:not-keyboard-open:max-h-[calc(56svh-max(1rem,var(--safe-top)))]',
        'max-sm:pointer-coarse:keyboard-open:max-h-[calc(100dvh-max(1rem,var(--safe-top))-var(--keyboard-height)-1rem)]',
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

  it('has one × to close it, last in the order of keys, whatever its shape', () => {
    for (const phone of ['dialog', 'top', 'drawer'] as const) {
      act(() => root.render(<p />));
      draw({ phone, defaultOpen: true });
      const closes = document.querySelectorAll('[aria-label="Close"]');
      expect(closes).toHaveLength(1);
      expect(
        [...document.querySelectorAll('[role=dialog] button')].at(-1),
      ).toBe(closes[0]);
      act(() => (closes[0] as HTMLElement).click());
      expect(slot('dialog-content')?.hasAttribute('data-open')).not.toBe(true);
    }
  });

  it('has no × while it can’t be dismissed', () => {
    draw({ defaultOpen: true, dismissible: false });
    expect(document.querySelector('[aria-label="Close"]')).toBeNull();
  });

  it('dims the page behind it', () => {
    draw({ defaultOpen: true });
    expect(classes(slot('dialog-backdrop'))).toEqual(
      expect.arrayContaining([
        'bg-transparent',
        'bg-[linear-gradient(oklch(0_0_0/0.5),oklch(0_0_0/0.5))]',
        'backdrop-blur-[6px]',
      ]),
    );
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
    expect(classes(trigger)).toContain('rounded-control');
    act(() => trigger?.click());
    expect(slot('dialog-content')).not.toBeNull();
  });

  it('has no bar at its top while it is a box', () => {
    draw({ defaultOpen: true });
    expect(slot('dialog-grip')).toBeNull();
  });

  it('is a sheet from the bottom on a phone when asked to be a drawer', () => {
    draw({ phone: 'drawer', defaultOpen: true });
    const content = slot('dialog-content');
    expect(content?.hasAttribute('data-drawer')).toBe(true);
    expect(classes(content)).toContain('bottom-0');
    expect(classes(content)).toContain('data-starting-style:translate-y-full');
    const sheet = document.querySelector<HTMLElement>('[data-sheet]');
    expect(sheet?.parentElement).toBe(content);
    expect(classes(sheet)).toContain('rounded-t-[2rem]');
    expect(classes(sheet)).toContain('max-w-lg');
    expect(sheet?.firstElementChild).toBe(slot('dialog-grip'));
    expect(slot('dialog-grip')?.getAttribute('aria-hidden')).toBe('true');
    expect(slot('dialog-title')?.textContent).toBe('Edit profile');
    expect(classes(slot('dialog-actions'))).toContain('flex-col');
  });

  it('runs its sheet’s surface on below it, so a pull past open shows no gap', () => {
    draw({ phone: 'drawer', defaultOpen: true });
    const sheet = document.querySelector<HTMLElement>('[data-sheet]');
    expect(classes(sheet)).toContain('after:top-[calc(100%-1px)]');
    expect(classes(sheet)).toContain('after:bg-popover');
  });

  it('closes on a press on the dim over its sheet', () => {
    const reasons: Array<string> = [];
    draw({
      phone: 'drawer',
      defaultOpen: true,
      onOpenChange: (_open, details) => reasons.push(details.reason),
    });
    pressOn(slot('dialog-backdrop'));
    expect(reasons).toEqual(['outside-press']);
  });

  it('refuses a press on the dim, and says so, while it can’t be dismissed', () => {
    const attempts: Array<string> = [];
    draw({
      phone: 'drawer',
      defaultOpen: true,
      dismissible: false,
      onDismissAttempt: (details) => attempts.push(details.reason),
    });
    pressOn(slot('dialog-backdrop'));
    expect(attempts).toEqual(['outside-press']);
    expect(slot('dialog-content')?.hasAttribute('data-open')).toBe(true);
  });

  it('scrolls what its sheet holds inside the sheet', () => {
    draw({ phone: 'drawer', defaultOpen: true });
    const body = slot('dialog-body');
    expect(body?.parentElement).toBe(
      document.querySelector<HTMLElement>('[data-sheet]'),
    );
    expect(classes(body)).toContain('overflow-y-auto');
    expect(classes(body)).toContain('min-h-0');
    expect(slot('dialog-title')?.parentElement).toBe(body);
    expect(slot('dialog-actions')?.parentElement).toBe(body);
  });

  it('takes a swipe on its sheet with use-gesture, and keeps touches from any zone around it', () => {
    draw({ phone: 'drawer', defaultOpen: true });
    expect(
      document
        .querySelector<HTMLElement>('[data-sheet]')
        ?.getAttribute('data-zone-gesture'),
    ).toBe('auto');
    for (const name of ['dialog-layer', 'dialog-content', 'dialog-backdrop']) {
      expect(slot(name)?.getAttribute('data-zone-gesture')).toBe('disabled');
    }
  });

  it('takes clicks whatever holds it, such as a Trail’s screens, which take none', () => {
    draw({ defaultOpen: true });
    expect(classes(slot('dialog-layer'))).toContain('pointer-events-auto');
  });

  it('dims and blurs the page on one element, on the sheet’s own curve, so both fade in with it', () => {
    draw({ phone: 'drawer', defaultOpen: true });
    const backdrop = slot('dialog-backdrop');
    expect(backdrop?.childElementCount).toBe(0);
    const curve = 'ease-[cubic-bezier(0.32,0.72,0,1)]';
    for (const name of [
      'backdrop-blur-[6px]',
      'transition-[opacity,backdrop-filter]',
      'data-starting-style:opacity-0',
      'data-held:not-data-ending-style:transition-none',
      curve,
    ])
      expect(classes(backdrop)).toContain(name);
    expect(classes(slot('dialog-content'))).toContain(curve);
  });

  it('leaves when let go far enough down or flicked, and not when brought back', () => {
    const at = (offset: number, velocity: number, furthest = offset) => ({
      offset,
      velocity,
      projected: offset,
      furthest,
    });
    expect(closes(40, at(40, 0), 400)).toBe(false);
    expect(closes(160, at(160, 0), 400)).toBe(true);
    expect(closes(40, at(40, 800), 400)).toBe(true);
    expect(closes(160, at(160, -300), 400)).toBe(false);
    expect(closes(160, at(160, 0, 240), 400)).toBe(false);
  });

  it('keeps its close button over a bar', () => {
    act(() =>
      root.render(
        <Dialog defaultOpen>
          <DialogContent>
            <DialogBar>
              <DialogTitle>Title</DialogTitle>
            </DialogBar>
          </DialogContent>
        </Dialog>,
      ),
    );
    const row = document.querySelector('[aria-label="Close"]')?.parentElement;
    expect(classes(row ?? null)).toContain('z-lifted');
  });

  it('keeps a touch on it or its dim from any Gesture Zone around it', () => {
    draw({ defaultOpen: true });
    for (const name of ['dialog-layer', 'dialog-content', 'dialog-backdrop']) {
      expect(slot(name)?.getAttribute('data-zone-gesture')).toBe('disabled');
    }
  });
});
