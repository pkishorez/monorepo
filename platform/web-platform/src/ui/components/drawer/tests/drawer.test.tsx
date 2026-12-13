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
    expect(slot('dialog-content')?.hasAttribute('data-drawer')).toBe(true);
    const sheet = document.querySelector<HTMLElement>('[data-sheet]');
    expect(classes(sheet)).toContain('rounded-t-[2rem]');
    expect(classes(sheet)).not.toContain('m-auto');
    expect(sheet?.firstElementChild).toBe(slot('dialog-grip'));
  });

  it('keeps the shape it opened in until it has closed', async () => {
    phone = true;
    draw();
    await open();
    phone = false;
    draw();
    expect(slot('dialog-content')?.hasAttribute('data-open')).toBe(true);
    expect(document.querySelector<HTMLElement>('[data-sheet]')).not.toBeNull();
  });

  it('is a dialog in the middle of the screen on anything else', async () => {
    draw();
    await open();
    const content = slot('dialog-content');
    expect(content?.getAttribute('data-presentation')).toBe('dialog');
    expect(classes(content)).toContain('m-auto');
    expect(classes(content)).toContain('rounded-sheet');
    expect(classes(content)).not.toContain('rounded-t-[2rem]');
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
    expect(
      document
        .querySelector<HTMLElement>('[data-sheet]')
        ?.getAttribute('data-zone-gesture'),
    ).toBe('auto');
    for (const name of ['dialog-layer', 'dialog-content', 'dialog-backdrop']) {
      expect(slot(name)?.getAttribute('data-zone-gesture')).toBe('disabled');
    }
  });
});
