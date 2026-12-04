// @vitest-environment jsdom
import { act, useState } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Gallery, GalleryItem } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * Gallery opens its items over the page: pressing one shows it, drawn
 * again in the gallery, with its caption and which of them it is; the
 * arrow keys move between them, and Close flies it home and gives the
 * page back. Motion is reduced here, so nothing waits on a flight but a
 * short fade. The flights themselves, and every touch, are checked in a
 * browser, on the docs page.
 */

// What jsdom lacks: media queries (reduced motion, a mouse), animations,
// scrolling, and watching sizes.
window.matchMedia = (query: string) =>
  ({
    matches: /prefers-reduced-motion|pointer: fine/.test(query),
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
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

const PHOTOS = ['river', 'canyon', 'ridge'];

function Photos() {
  return (
    <Gallery>
      {PHOTOS.map((name) => (
        <GalleryItem
          key={name}
          aria-label={name}
          caption={`The ${name}`}
          view={<img src={`/${name}-large.jpg`} alt="" />}
        >
          <img src={`/${name}.jpg`} alt="" />
        </GalleryItem>
      ))}
    </Gallery>
  );
}

const draw = (page: React.ReactNode) => act(() => root.render(page));
const items = () => [
  ...document.querySelectorAll<HTMLElement>('[data-slot="gallery-item"]'),
];
const screen = () =>
  document.querySelector<HTMLElement>('[data-slot="gallery-screen"]');
const count = () => screen()?.querySelector('[aria-live]')?.textContent;
const caption = () => screen()?.querySelector('.text-body')?.textContent;
/** Where the shown item is drawn. */
const shownView = () =>
  screen()?.querySelector<HTMLElement>(
    '[data-slot="gallery-slide"][data-shown] [inert]',
  );
const press = (element: Element | undefined | null) =>
  act(() => {
    element?.dispatchEvent(new MouseEvent('click', { bubbles: true }));
  });
const key = (name: string) =>
  act(() => {
    screen()?.dispatchEvent(
      new KeyboardEvent('keydown', { key: name, bubbles: true }),
    );
  });
/** Waits out the short fade a close is under reduced motion, then says it is gone. */
const closed = async () => {
  await act(() => new Promise((resolve) => setTimeout(resolve, 400)));
  expect(screen()).toBeNull();
};

describe('Gallery', () => {
  it('draws its items on the page, each a button that opens it', () => {
    draw(<Photos />);
    expect(items()).toHaveLength(3);
    expect(items()[0]?.getAttribute('role')).toBe('button');
    expect(items()[0]?.getAttribute('aria-haspopup')).toBe('dialog');
    expect(screen()).toBeNull();
  });

  it('opens on the item pressed, drawn again from its view, with its caption and count', () => {
    draw(<Photos />);
    press(items()[1]);
    expect(screen()).not.toBeNull();
    expect(count()).toBe('2 of 3');
    expect(caption()).toBe('The canyon');
    expect(shownView()?.querySelector('img')?.getAttribute('src')).toBe(
      '/canyon-large.jpg',
    );
  });

  it('leaves the shown item’s place on the page empty', () => {
    draw(<Photos />);
    press(items()[1]);
    expect(items()[1]?.hasAttribute('data-shown')).toBe(true);
    expect(items()[0]?.hasAttribute('data-shown')).toBe(false);
  });

  it('draws a copy to look at: it takes no presses and no focus', () => {
    draw(<Photos />);
    press(items()[0]);
    expect(shownView()?.hasAttribute('inert')).toBe(true);
  });

  it('moves between items with the arrow keys, and stops at the ends', () => {
    draw(<Photos />);
    press(items()[0]);
    key('ArrowLeft');
    expect(count()).toBe('1 of 3');
    key('ArrowRight');
    expect(count()).toBe('2 of 3');
    expect(caption()).toBe('The canyon');
    expect(items()[1]?.hasAttribute('data-shown')).toBe(true);
    expect(items()[0]?.hasAttribute('data-shown')).toBe(false);
    key('ArrowRight');
    key('ArrowRight');
    expect(count()).toBe('3 of 3');
  });

  it('says nothing of a count with one item, and draws its children when it has no view', () => {
    draw(
      <Gallery>
        <GalleryItem>
          <div className="card">A card</div>
        </GalleryItem>
      </Gallery>,
    );
    press(items()[0]);
    expect(count()).toBeUndefined();
    expect(shownView()?.textContent).toBe('A card');
  });

  it('closes from its Close button, giving the item its place back', async () => {
    draw(<Photos />);
    press(items()[2]);
    press(screen()?.querySelector('[aria-label="Close"]'));
    await closed();
    expect(items()[2]?.hasAttribute('data-shown')).toBe(false);
  });

  it('opens on Enter or Space, as a button does', () => {
    draw(<Photos />);
    act(() => {
      items()[2]?.dispatchEvent(
        new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
      );
    });
    expect(count()).toBe('3 of 3');
  });

  it('is opened, moved and closed by the app with index and onIndexChange', async () => {
    const changes: Array<number | null> = [];
    let open: (index: number | null) => void = () => {};
    function App() {
      const [index, setIndex] = useState<number | null>(null);
      open = setIndex;
      return (
        <Gallery
          index={index}
          onIndexChange={(next) => {
            changes.push(next);
            setIndex(next);
          }}
        >
          {PHOTOS.map((name) => (
            <GalleryItem key={name}>
              <img src={`/${name}.jpg`} alt="" />
            </GalleryItem>
          ))}
        </Gallery>
      );
    }
    draw(<App />);
    act(() => open(1));
    expect(count()).toBe('2 of 3');
    key('ArrowRight');
    expect(changes).toEqual([2]);
    expect(count()).toBe('3 of 3');
    act(() => open(null));
    await closed();
  });

  it('refuses an item outside a gallery', () => {
    const quiet = vi.spyOn(console, 'error').mockImplementation(() => {});
    expect(() => draw(<GalleryItem>Alone</GalleryItem>)).toThrow(
      'A GalleryItem goes in a Gallery.',
    );
    quiet.mockRestore();
  });
});
