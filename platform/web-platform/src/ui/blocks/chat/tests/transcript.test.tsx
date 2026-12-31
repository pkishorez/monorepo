import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import {
  afterAll,
  afterEach,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from 'vitest';
import { Transcript } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const VIEW = 500;
let view = VIEW;
let drawnAt = 1;
const FOOT = 32;
const OLDER_ROW = 48;

const heights = new Map<string, number>();
const heightOf = (key: string) => heights.get(key) ?? 100;
const scrolls = new WeakMap<Element, number>();

type Box = { top: number; height: number };

const layout = (scroller: HTMLElement) => {
  const boxes = new Map<Element, Box>();
  const column = scroller.firstElementChild as HTMLElement;
  const start = -(scrolls.get(scroller) ?? 0);
  let y = start;
  for (const part of column.children) {
    const element = part as HTMLElement;
    if (element.style.paddingTop !== '') {
      const top = y;
      y += parseFloat(element.style.paddingTop) || 0;
      for (const item of element.children) {
        const height = heightOf((item as HTMLElement).dataset.key!);
        boxes.set(item, { top: y, height });
        if (item.firstElementChild)
          boxes.set(item.firstElementChild, { top: y, height });
        y += height;
      }
      y += parseFloat(element.style.paddingBottom) || 0;
      boxes.set(element, { top, height: y - top });
    } else if (element.getAttribute('aria-hidden') === 'true') {
      const height = parseFloat(element.style.height) || 0;
      boxes.set(element, { top: y, height });
      y += height;
    } else {
      boxes.set(element, { top: y, height: OLDER_ROW });
      y += OLDER_ROW;
    }
  }
  boxes.set(column, { top: start, height: y + FOOT - start });
  boxes.set(scroller, { top: 0, height: view });
  return boxes;
};

const scrollerOf = (element: Element) =>
  element.closest<HTMLElement>('[role="log"]');
const contentHeight = (scroller: HTMLElement) => {
  const saved = scrolls.get(scroller) ?? 0;
  scrolls.set(scroller, 0);
  const height = layout(scroller).get(scroller.firstElementChild!)!.height;
  scrolls.set(scroller, saved);
  return height;
};

const descriptors = {
  getBoundingClientRect: Object.getOwnPropertyDescriptor(
    Element.prototype,
    'getBoundingClientRect',
  )!,
  scrollTop: Object.getOwnPropertyDescriptor(Element.prototype, 'scrollTop')!,
  scrollHeight: Object.getOwnPropertyDescriptor(
    Element.prototype,
    'scrollHeight',
  )!,
  clientHeight: Object.getOwnPropertyDescriptor(
    Element.prototype,
    'clientHeight',
  )!,
};

beforeAll(() => {
  Object.defineProperties(Element.prototype, {
    getBoundingClientRect: {
      configurable: true,
      value(this: Element) {
        const scroller = scrollerOf(this);
        const box = scroller ? layout(scroller).get(this) : undefined;
        const top = (box?.top ?? 0) * drawnAt;
        const height = (box?.height ?? 0) * drawnAt;
        return {
          top,
          bottom: top + height,
          height,
          left: 0,
          right: 0,
          width: 0,
          x: 0,
          y: top,
        } as DOMRect;
      },
    },
    scrollTop: {
      configurable: true,
      get(this: Element) {
        return scrolls.get(this) ?? 0;
      },
      set(this: HTMLElement, value: number) {
        const most = Math.max(0, contentHeight(this) - view);
        scrolls.set(this, Math.min(Math.max(value, 0), most));
      },
    },
    scrollHeight: {
      configurable: true,
      get(this: HTMLElement) {
        return this.getAttribute('role') === 'log'
          ? Math.max(view, contentHeight(this))
          : 0;
      },
    },
    clientHeight: {
      configurable: true,
      get(this: Element) {
        return this.getAttribute('role') === 'log' ? view : 0;
      },
    },
  });
});

beforeAll(() => {
  vi.spyOn(HTMLElement.prototype, 'offsetHeight', 'get').mockImplementation(
    function (this: HTMLElement) {
      return this.clientHeight;
    },
  );
});

afterAll(() => {
  vi.restoreAllMocks();
  Object.defineProperties(Element.prototype, descriptors);
});

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  heights.clear();
  view = VIEW;
  drawnAt = 1;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
});

type Item = { readonly id: string; readonly text: string };

const itemsOf = (from: number, to: number): Array<Item> =>
  Array.from({ length: to - from }, (_, i) => ({
    id: `m${from + i}`,
    text: `Message ${from + i}`,
  }));

const keyOf = (item: Item) => item.id;
const draw = (item: Item) => <p>{item.text}</p>;

const show = (
  items: ReadonlyArray<Item>,
  props: {
    pinned?: string | null;
    follow?: boolean;
    hasOlder?: boolean;
    onOlder?: () => unknown;
  } = {},
) =>
  act(() =>
    root.render(
      <Transcript items={items} keyOf={keyOf} {...props}>
        {draw}
      </Transcript>,
    ),
  );

const scroller = () => host.querySelector<HTMLElement>('[role="log"]')!;
const drawnKeys = () =>
  [...host.querySelectorAll<HTMLElement>('[data-key]')].map(
    (element) => element.dataset.key!,
  );
const topOf = (key: string) =>
  host.querySelector(`[data-key="${key}"]`)!.getBoundingClientRect().top;
const atEnd = () => scroller().scrollTop === scroller().scrollHeight - view;
const jump = () =>
  host.querySelector<HTMLButtonElement>(
    '[aria-label="Go to the latest message"]',
  );

const scrollTo = (top: number) =>
  act(() => {
    scroller().scrollTop = top;
    scroller().dispatchEvent(new Event('scroll'));
  });

describe('Transcript', () => {
  it('opens at the end, drawing only what is near it', () => {
    show(itemsOf(0, 200));
    expect(atEnd()).toBe(true);
    const drawn = drawnKeys();
    expect(drawn.at(-1)).toBe('m199');
    expect(drawn.length).toBeLessThan(20);
    expect(jump()).toBe(null);
  });

  it('draws only what is near the view as it scrolls, keeping the rest as room', () => {
    const items = itemsOf(0, 200);
    show(items);
    show(items);
    const height = scroller().scrollHeight;
    scrollTo(10_000);
    const drawn = drawnKeys();
    expect(drawn).toContain('m100');
    expect(drawn.length).toBeLessThan(20);
    expect(scroller().scrollHeight).toBe(height);
    expect(jump()).not.toBe(null);
  });

  it('keeps its end in view as the view gets shorter, and stays put for a reader further up', () => {
    const items = itemsOf(0, 50);
    show(items);
    scrollTo(1000);
    scrollTo(10_000);
    view = VIEW - 300;
    show(items);
    expect(atEnd()).toBe(true);
    scrollTo(1000);
    view = VIEW;
    show(items);
    expect(scroller().scrollTop).toBe(1000);
  });

  it('follows a reply that grows while the reader is at the end', () => {
    const items = itemsOf(0, 50);
    show(items, { follow: true });
    show(items, { follow: true });
    scrollTo(scroller().scrollTop - 4);
    heights.set('m49', 900);
    show([...items.slice(0, 49), { id: 'm49', text: 'Longer now' }], {
      follow: true,
    });
    expect(atEnd()).toBe(true);
  });

  it('stays put while following once the reader scrolls up', () => {
    const items = itemsOf(0, 50);
    show(items, { follow: true });
    show(items, { follow: true });
    scrollTo(scroller().scrollTop - 300);
    const shown = topOf('m47');
    heights.set('m49', 900);
    show([...items.slice(0, 49), { id: 'm49', text: 'Longer now' }], {
      follow: true,
    });
    expect(topOf('m47')).toBe(shown);
    expect(atEnd()).toBe(false);
  });

  it('stays at the end as what it opened on grows and more arrives', () => {
    const items = itemsOf(0, 50);
    show(items);
    show(items);
    heights.set('m49', 900);
    show([...items.slice(0, 49), { id: 'm49', text: 'Longer now' }]);
    expect(atEnd()).toBe(true);
    show(itemsOf(0, 60));
    expect(atEnd()).toBe(true);
    expect(jump()).toBe(null);
  });

  it('leaves the end for a scroll the page has not told of yet', () => {
    const items = itemsOf(0, 50);
    show(items);
    show(items);
    const top = scroller().scrollTop - 300;
    scroller().scrollTop = top;
    show([...items]);
    expect(scroller().scrollTop).toBe(top);
  });

  it('never moves as a reply grows, once the reader has scrolled', () => {
    const items = itemsOf(0, 50);
    show(items);
    show(items);
    scrollTo(scroller().scrollTop - 4);
    const top = scroller().scrollTop;
    const shown = topOf('m47');
    heights.set('m49', 900);
    show([...items.slice(0, 49), { id: 'm49', text: 'Longer now' }]);
    expect(scroller().scrollTop).toBe(top);
    expect(topOf('m47')).toBe(shown);
    expect(jump()).not.toBe(null);
  });

  it('asks for older messages near the top, and keeps the view as they arrive', () => {
    const onOlder = vi.fn(() => Promise.resolve());
    show(itemsOf(100, 130), { hasOlder: true, onOlder });
    scrollTo(1000);
    expect(onOlder).not.toHaveBeenCalled();
    scrollTo(120);
    expect(onOlder).toHaveBeenCalledTimes(1);
    const [first] = drawnKeys().filter((key) => topOf(key) + heightOf(key) > 0);
    const shown = topOf(first!);
    for (let i = 50; i < 100; i++) heights.set(`m${i}`, 60 + (i % 7) * 30);
    show(itemsOf(50, 130), { hasOlder: true, onOlder });
    expect(topOf(first!)).toBe(shown);
    scrollTo(scroller().scrollTop - 400);
    expect(drawnKeys()).toContain('m99');
    expect(topOf(first!)).toBe(shown + 400);
  });

  it('asks once per first message', () => {
    const onOlder = vi.fn(() => new Promise(() => {}));
    show(itemsOf(0, 3), { hasOlder: true, onOlder });
    scrollTo(0);
    scrollTo(1);
    expect(onOlder).toHaveBeenCalledTimes(1);
  });

  it('puts a sent message near the top, with room for the reply under it', () => {
    const items = itemsOf(0, 50);
    show(items, { pinned: null });
    const sent = [...items, { id: 'sent', text: 'Hello' }];
    heights.set('sent', 60);
    show(sent, { pinned: 'sent' });
    expect(topOf('sent')).toBe(16);
    expect(atEnd()).toBe(true);
    heights.set('reply', 100);
    show([...sent, { id: 'reply', text: 'Hi' }], { pinned: 'sent' });
    expect(topOf('sent')).toBe(16);
    heights.set('reply', 2000);
    show([...sent, { id: 'reply', text: 'Hi, at length' }], {
      pinned: 'sent',
    });
    expect(topOf('sent')).toBe(16);
    expect(jump()).not.toBe(null);
  });

  it('keeps a sent message near the top when the view grows under it', () => {
    const items = itemsOf(0, 30);
    show(items);
    show(items);
    view = 300;
    show(items);
    const sent = [...items, { id: 'sent', text: 'Fix it' }];
    show(sent, { pinned: 'sent' });
    expect(topOf('sent')).toBe(16);
    view = VIEW;
    scrollTo(scroller().scrollTop);
    show(sent, { pinned: 'sent' });
    expect(topOf('sent')).toBe(16);
  });

  it('keeps a sent message near the top when the view grows as the reply comes', () => {
    view = 300;
    show(itemsOf(0, 1), { pinned: null });
    const sent = [...itemsOf(0, 1), { id: 'sent', text: 'Hello' }];
    show(sent, { pinned: 'sent' });
    expect(topOf('sent')).toBe(16);
    view = VIEW;
    heights.set('reply', 400);
    scroller().scrollTop = 0;
    show([...sent, { id: 'reply', text: 'Hi' }], { pinned: 'sent' });
    expect(topOf('sent')).toBe(16);
  });

  it('puts it at the same place while the screen it is on is drawn smaller', () => {
    const items = itemsOf(0, 50);
    drawnAt = 0.5;
    show(items, { pinned: null });
    heights.set('sent', 60);
    show([...items, { id: 'sent', text: 'Hello' }], { pinned: 'sent' });
    drawnAt = 1;
    expect(topOf('sent')).toBe(16);
    expect(atEnd()).toBe(true);
  });

  it('does not move to what is pinned on its first draw', () => {
    show(itemsOf(0, 50), { pinned: 'm40' });
    expect(atEnd()).toBe(true);
  });

  it.each([
    ['at the end', null],
    ['where it was read', 3000],
  ])(
    'is still %s after it was hidden, as in a tab left for another',
    (_, at) => {
      const items = itemsOf(0, 200);
      show(items);
      show(items);
      if (at !== null) scrollTo(at);
      show(items);
      const { scrollTop } = scroller();
      view = 0;
      show(items);
      view = VIEW;
      scrollTo(0);
      show(items);
      expect(scroller().scrollTop).toBe(scrollTop);
    },
  );

  it('goes back to the end on the button', () => {
    show(itemsOf(0, 200));
    scrollTo(3000);
    act(() => jump()!.click());
    expect(atEnd()).toBe(true);
    expect(drawnKeys().at(-1)).toBe('m199');
    expect(jump()).toBe(null);
  });
});
