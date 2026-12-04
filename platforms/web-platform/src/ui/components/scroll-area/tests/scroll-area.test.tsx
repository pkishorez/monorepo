// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { ScrollArea } from '../index.ts';
import type { ScrollAreaProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * ScrollArea puts UI SDK's parts together around what scrolls: the
 * area takes the app's class, the viewport every other prop, and a
 * scrollbar is drawn for each way it scrolls.
 */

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

const draw = (props: Partial<ScrollAreaProps> = {}) => {
  act(() =>
    root.render(
      <ScrollArea className="h-64" {...props}>
        <p>Release notes</p>
      </ScrollArea>,
    ),
  );
};

const slot = (name: string) =>
  host.querySelector<HTMLElement>(`[data-slot="${name}"]`);
const all = (name: string) => [
  ...host.querySelectorAll<HTMLElement>(`[data-slot="${name}"]`),
];

describe('ScrollArea', () => {
  it('puts what scrolls inside the viewport', () => {
    draw();
    expect(slot('scroll-area-viewport')?.textContent).toBe('Release notes');
  });

  it("gives the app's class to the area, last", () => {
    draw();
    expect(slot('scroll-area')?.className.split(' ').at(-1)).toBe('h-64');
  });

  it('gives every other prop to the viewport, the element that scrolls', () => {
    draw({ role: 'region', 'aria-label': 'Release notes' });
    const viewport = slot('scroll-area-viewport');
    expect(viewport?.getAttribute('role')).toBe('region');
    expect(viewport?.getAttribute('aria-label')).toBe('Release notes');
    expect(slot('scroll-area')?.getAttribute('role')).toBeNull();
  });

  it('draws one scrollbar for each way it scrolls', () => {
    draw();
    expect(
      all('scroll-area-scrollbar').map((bar) => bar.dataset.orientation),
    ).toEqual(['vertical']);
    draw({ orientation: 'horizontal' });
    expect(
      all('scroll-area-scrollbar').map((bar) => bar.dataset.orientation),
    ).toEqual(['horizontal']);
    draw({ orientation: 'both' });
    expect(all('scroll-area-scrollbar')).toHaveLength(2);
    expect(slot('scroll-area-corner')).not.toBeNull();
  });

  it('shows a scrollbar only while UI SDK says it should', () => {
    draw();
    expect(slot('scroll-area-scrollbar')?.className).toContain(
      'data-visible:opacity-100',
    );
    expect(slot('scroll-area-thumb')).not.toBeNull();
  });
});
