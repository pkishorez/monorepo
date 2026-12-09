// @vitest-environment jsdom
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { renderToStaticMarkup } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { FADE_MS, IFrame } from '../index.ts';
import type { IFrameProps } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * IFrame hides its page until it has loaded, with a fallback at its
 * center, then fades the fallback out and the page in.
 */

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  vi.useFakeTimers();
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const draw = (props: Partial<IFrameProps> = {}) =>
  act(() =>
    root.render(<IFrame src="https://a.test/" title="A page" {...props} />),
  );

const frame = () => host.querySelector('iframe')!;
const fallback = () => host.querySelector<HTMLElement>('[data-fallback]');
const visible = (element: Element) =>
  element.className.split(' ').includes('opacity-100');
const load = () =>
  act(() => {
    frame().dispatchEvent(new Event('load'));
  });

describe('IFrame', () => {
  it('shows kestack loading at its center, and hides the page, until it loads', () => {
    draw();
    expect(visible(frame())).toBe(false);
    expect(fallback()?.querySelector('[role="status"]')?.textContent).toBe(
      'kestack',
    );
  });

  it('fades the page in and the fallback out once loaded, then drops the fallback', () => {
    const loaded = vi.fn();
    draw({ onLoad: loaded });
    load();
    expect(visible(frame())).toBe(true);
    expect(fallback()?.className).toContain('opacity-0');
    expect(fallback()?.getAttribute('aria-hidden')).toBe('true');
    act(() => vi.advanceTimersByTime(FADE_MS));
    expect(fallback()).toBeNull();
    expect(loaded).toHaveBeenCalledOnce();
  });

  it('shows nothing while loading with no fallback', () => {
    draw({ fallback: null });
    expect(fallback()).toBeNull();
    expect(visible(frame())).toBe(false);
  });

  it('shows any element as its fallback', () => {
    draw({ fallback: <p>Waiting</p> });
    expect(fallback()?.textContent).toBe('Waiting');
  });

  it('hides the page again for a new src, until that one loads', () => {
    draw();
    load();
    act(() => vi.advanceTimersByTime(FADE_MS));
    draw({ src: 'https://b.test/' });
    expect(visible(frame())).toBe(false);
    expect(fallback()).not.toBeNull();
    load();
    expect(visible(frame())).toBe(true);
  });

  it('makes no frame on the server, so none loads before React listens', () => {
    const html = renderToStaticMarkup(
      <IFrame src="https://a.test/" title="A page" />,
    );
    expect(html).not.toContain('<iframe');
    expect(html).toContain('kestack');
  });

  it('sizes the box with its className', () => {
    draw({ className: 'h-28 rounded-xl' });
    expect(host.firstElementChild?.className).toContain('h-28');
  });
});
