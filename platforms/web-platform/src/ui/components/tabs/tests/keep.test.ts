// @vitest-environment jsdom
import { afterEach, describe, expect, it } from 'vitest';
import { createKeep } from '../keep.ts';

/*
 * A row of tabs 40px tall at the top of a scroller, and two panels under
 * it, the row 16px down at rest. A test has no layout, so the boxes are
 * worked out from the scroller's own `scrollTop`.
 */
const setUp = () => {
  const scroller = document.createElement('div');
  scroller.style.overflowY = 'auto';
  Object.defineProperty(scroller, 'scrollHeight', { value: 3000 });
  Object.defineProperty(scroller, 'clientHeight', { value: 500 });
  const row = document.createElement('div');
  const viewport = document.createElement('div');
  const one = document.createElement('div');
  const two = document.createElement('div');
  viewport.append(one, two);
  scroller.append(row, viewport);
  document.body.append(scroller);
  // 16px down at rest, and held there at the top.
  row.getBoundingClientRect = () => {
    const free = 16 - scroller.scrollTop;
    const top = row.style.position === 'static' ? free : Math.max(0, free);
    return { top } as DOMRect;
  };
  const keep = createKeep({
    row: () => row,
    viewport: () => viewport,
    panels: () => [one, two],
  });
  return { scroller, one, two, keep };
};

afterEach(() => document.body.replaceChildren());

describe('each panel’s own place', () => {
  it('opens the next panel at its top, and the one it left where it was', () => {
    const { scroller, one, two, keep } = setUp();
    scroller.scrollTop = 600;
    keep.leave(0);
    expect(scroller.scrollTop).toBe(17);
    expect(one.style.translate).toBe('0 -583px');
    expect(two.style.translate).toBe('');
    keep.land(1);
    expect(scroller.scrollTop).toBe(17);
    expect(one.style.translate).toBe('');
    scroller.scrollTop = 117;
    keep.leave(1);
    expect(two.style.translate).toBe('0 -100px');
    expect(one.style.translate).toBe('0 -583px');
    keep.land(0);
    expect(scroller.scrollTop).toBe(600);
  });

  it('puts the same panel back when the swipe springs back', () => {
    const { scroller, one, keep } = setUp();
    scroller.scrollTop = 600;
    keep.leave(0);
    keep.leave(0);
    keep.land(0);
    expect(scroller.scrollTop).toBe(600);
    expect(one.style.translate).toBe('');
  });

  it('leaves the scroll alone, and forgets every place, with nothing under the row', () => {
    const { scroller, one, two, keep } = setUp();
    scroller.scrollTop = 600;
    keep.leave(0);
    keep.land(1);
    scroller.scrollTop = 0;
    keep.leave(1);
    expect(one.style.translate).toBe('');
    expect(two.style.translate).toBe('');
    keep.land(0);
    expect(scroller.scrollTop).toBe(0);
  });
});
