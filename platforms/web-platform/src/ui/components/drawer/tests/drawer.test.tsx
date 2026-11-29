// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { Button } from '../../button/index.ts';
import {
  Drawer,
  DrawerActions,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerTitle,
  DrawerTrigger,
} from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * A Drawer is a sheet from the bottom on a phone, with a bar at its top,
 * and a dialog box in the middle of the screen on anything else. Either
 * way it is named by its title, and off limits to any Gesture Zone
 * around it.
 */

// What jsdom lacks and UI SDK asks for: media queries, answered as a
// phone or as a desktop would, running animations, of which there are
// none, scrolling, and watching sizes and what is in view.
let phone = false;
window.matchMedia = (query: string) =>
  ({
    matches: phone && /pointer: coarse|max-width/.test(query),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList;
Element.prototype.getAnimations ??= () => [];
Element.prototype.scrollIntoView ??= () => {};
Element.prototype.scrollTo ??= () => {};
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
  phone = false;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

const draw = () =>
  act(() =>
    root.render(
      <Drawer>
        <DrawerTrigger render={<Button variant="secondary" />}>
          Filters
        </DrawerTrigger>
        <DrawerContent>
          <DrawerTitle>Filters</DrawerTitle>
          <DrawerDescription>Narrow down the inbox.</DrawerDescription>
          <DrawerActions>
            <DrawerClose render={<Button />}>Show messages</DrawerClose>
          </DrawerActions>
        </DrawerContent>
      </Drawer>,
    ),
  );

// Opens it from its trigger, and waits for UI SDK to load what moves a sheet.
const open = async () => {
  await act(async () => {
    document.querySelector<HTMLElement>('button[aria-haspopup]')?.click();
    await new Promise((resolve) => setTimeout(resolve, 50));
  });
};

const slot = (name: string) =>
  document.querySelector<HTMLElement>(`[data-slot="${name}"]`);

const classes = (element: Element | null) =>
  element?.className.split(' ') ?? [];

describe('Drawer', () => {
  it('is a sheet from the bottom on a phone, with a bar at its top', async () => {
    phone = true;
    draw();
    await open();
    const sheet = slot('drawer-content');
    expect(sheet?.getAttribute('data-side')).toBe('bottom');
    expect(sheet?.getAttribute('data-driver')).toBe('pointer');
    expect(classes(sheet)).toContain('rounded-t-2xl');
    expect(classes(sheet)).not.toContain('m-auto');
    expect(sheet?.firstElementChild).toBe(slot('dialog-grip'));
  });

  it('keeps the shape it opened in until it has closed', async () => {
    phone = true;
    draw();
    await open();
    // The phone is turned on its side, and is a phone no more.
    phone = false;
    draw();
    expect(slot('drawer-content')?.hasAttribute('data-open')).toBe(true);
    expect(slot('dialog-content')).toBeNull();
  });

  it('is a dialog in the middle of the screen on anything else', async () => {
    draw();
    await open();
    const content = slot('dialog-content');
    expect(content?.getAttribute('data-presentation')).toBe('dialog');
    expect(classes(content)).toContain('m-auto');
    expect(classes(content)).toContain('rounded-2xl');
    expect(classes(content)).not.toContain('rounded-t-2xl');
  });

  it('is named by its title and described by its description', async () => {
    draw();
    await open();
    const content = slot('dialog-content');
    const title = slot('dialog-title');
    expect(title?.textContent).toBe('Filters');
    expect(content?.getAttribute('aria-labelledby')).toBe(title?.id);
    expect(content?.getAttribute('aria-describedby')).toBe(
      slot('dialog-description')?.id,
    );
  });

  it('stacks its buttons on a narrow screen', async () => {
    draw();
    await open();
    expect(classes(slot('dialog-actions'))).toContain('flex-col');
    expect(classes(slot('dialog-actions'))).toContain('sm:flex-row');
  });

  it('keeps a touch on it or its dim from any Gesture Zone around it', async () => {
    phone = true;
    draw();
    await open();
    for (const name of ['dialog-layer', 'drawer-content', 'drawer-backdrop']) {
      expect(slot(name)?.getAttribute('data-zone-gesture')).toBe('disabled');
    }
  });
});
