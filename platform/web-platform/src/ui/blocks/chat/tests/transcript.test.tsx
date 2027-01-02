import { act, useLayoutEffect, useRef } from 'react';
import type { ReactNode } from 'react';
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
import { setReduceMotion } from '../../../foundations/index.ts';
import { Transcript } from '../index.ts';

vi.hoisted(() =>
  vi.useFakeTimers({
    toFake: [
      'setTimeout',
      'clearTimeout',
      'requestAnimationFrame',
      'cancelAnimationFrame',
      'performance',
    ],
  }),
);

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const VIEW = 500;
let view = VIEW;
let drawnAt = 1;
let bounce = 0;
const FOOT = 32;
const OLDER_ROW = 48;
const LEAD = 24;

const heights = new Map<string, number>();
const heightOf = (key: string) => heights.get(key) ?? 100;
const scrolls = new WeakMap<Element, number>();

type Box = { top: number; height: number };

const layout = (scroller: HTMLElement) => {
  const boxes = new Map<Element, Box>();
  const column = scroller.firstElementChild as HTMLElement;
  const start = -(scrolls.get(scroller) ?? 0);
  let y = start;
  const parts = [...column.children] as Array<HTMLElement>;
  const [list, room] = parts.slice(-2);
  for (const element of parts) {
    const top = y;
    if (element === list) {
      for (const child of element.children) {
        const item = child as HTMLElement;
        const space = item.previousElementSibling === null ? LEAD : 0;
        const height = heightOf(item.dataset.key!);
        y += parseFloat(item.style.marginTop) || 0;
        boxes.set(item, { top: y, height: height + space });
        if (item.firstElementChild)
          boxes.set(item.firstElementChild, { top: y + space, height });
        y += height + space;
      }
      y = Math.max(y, top + (parseFloat(element.style.minHeight) || 0));
    } else if (element === room) y += parseFloat(element.style.height) || 0;
    else y += OLDER_ROW;
    boxes.set(element, { top, height: y - top });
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

const watchers = new Set<Watcher>();

class Watcher {
  readonly sizes = new Map<Element, number>();
  readonly onResize: () => void;
  constructor(onResize: () => void) {
    this.onResize = onResize;
    watchers.add(this);
  }
  observe(element: Element) {
    this.sizes.set(element, NaN);
  }
  unobserve(element: Element) {
    this.sizes.delete(element);
  }
  disconnect() {
    this.sizes.clear();
  }
  check() {
    let isChanged = false;
    for (const [element, before] of this.sizes) {
      const { height } = element.getBoundingClientRect();
      if (height !== before) isChanged = true;
      this.sizes.set(element, height);
    }
    if (isChanged) this.onResize();
  }
}

const resized = () =>
  act(() => {
    for (const watcher of watchers) watcher.check();
  });

const resizeAlone = (key: string, height: number) => {
  resized();
  heights.set(key, height);
  resized();
};

beforeAll(() => {
  vi.stubGlobal('ResizeObserver', Watcher);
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
        const scrolled = scrolls.get(this) ?? 0;
        if (this.getAttribute('role') !== 'log' || scrolled === 0)
          return scrolled;
        const most =
          Math.max(0, contentHeight(this as HTMLElement) - view) + bounce;
        scrolls.set(this, Math.min(scrolled, most));
        return scrolls.get(this)!;
      },
      set(this: HTMLElement, value: number) {
        const most = Math.max(0, contentHeight(this) - view) + bounce;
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
  vi.unstubAllGlobals();
  Object.defineProperties(Element.prototype, descriptors);
});

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  heights.clear();
  view = VIEW;
  drawnAt = 1;
  bounce = 0;
  setReduceMotion('off');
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

function Measuring({ text }: Item) {
  const own = useRef<HTMLParagraphElement>(null);
  useLayoutEffect(() => void own.current!.closest('[role="log"]')!.scrollTop);
  return <p ref={own}>{text}</p>;
}

const drawMeasuring = (item: Item) => <Measuring {...item} />;

interface Given {
  readonly pinned?: string | null;
  readonly hasOlder?: boolean;
  readonly onOlder?: () => unknown;
  readonly id?: string;
  readonly keeps?: (item: Item) => boolean;
  readonly children?: (item: Item) => ReactNode;
}

const show = (items: ReadonlyArray<Item>, props: Given = {}) =>
  act(() =>
    root.render(
      <Transcript items={items} keyOf={keyOf} {...props}>
        {props.children ?? draw}
      </Transcript>,
    ),
  );

const scroller = () => host.querySelector<HTMLElement>('[role="log"]')!;
const drawnKeys = () =>
  [...host.querySelectorAll<HTMLElement>('[data-key]')].map(
    (element) => element.dataset.key!,
  );
const topOf = (key: string) =>
  host
    .querySelector(`[data-key="${key}"]`)!
    .firstElementChild!.getBoundingClientRect().top;
const endTop = () => scroller().scrollHeight - view;
const atEnd = () => Math.abs(scroller().scrollTop - endTop()) < 1;
const jump = () =>
  [...host.querySelectorAll('button')].find(
    (button) => button.closest('[inert]') === null,
  ) ?? null;

const pass = (ms: number) => act(() => vi.advanceTimersByTimeAsync(ms));
const settle = () => pass(2000);

const touch = (type: 'touchstart' | 'touchend') =>
  scroller().dispatchEvent(Object.assign(new Event(type), { touches: [] }));

const scrollAlone = (top: number) =>
  act(() => {
    scroller().scrollTop = top;
    scroller().dispatchEvent(new Event('scroll'));
  });

const wheelTo = (top: number) => {
  act(() => void scroller().dispatchEvent(new Event('wheel')));
  scrollAlone(top);
};

const sentAfter = (items: ReadonlyArray<Item>) => [
  ...items,
  { id: 'sent', text: 'Hello' },
];

const MIDDLE = (VIEW - 60) / 2;

describe('Transcript', () => {
  it('opens at the end, drawing only what is near it', () => {
    show(itemsOf(0, 200));
    expect(atEnd()).toBe(true);
    expect(drawnKeys().at(-1)).toBe('m199');
    expect(drawnKeys().length).toBeLessThan(20);
    expect(jump()).toBe(null);
  });

  it('stays at the end as all of the chat takes the place of its last words, and as what is there grows', () => {
    show(itemsOf(0, 1));
    show(itemsOf(0, 2000));
    expect(atEnd()).toBe(true);
    heights.set('m1999', 900);
    show(itemsOf(0, 2000));
    expect(atEnd()).toBe(true);
    show(itemsOf(0, 2010));
    expect(atEnd()).toBe(true);
    expect(jump()).toBe(null);
  });

  it('moves nothing that is read while scrolling through messages never measured, slow or faster than it draws', async () => {
    for (let i = 0; i < 300; i++) heights.set(`m${i}`, 40 + ((i * 37) % 400));
    for (const scrollsAtOnce of [1, 3]) {
      show([]);
      show(itemsOf(0, 300));
      for (let step = 0; step < 60; step += 1) {
        const before = new Map(drawnKeys().map((key) => [key, topOf(key)]));
        const { scrollTop } = scroller();
        act(() => {
          scroller().dispatchEvent(new Event('wheel'));
          for (let i = 1; i <= scrollsAtOnce; i++) {
            scroller().scrollTop = scrollTop - i * 120;
            scroller().dispatchEvent(new Event('scroll'));
          }
        });
        const read = drawnKeys().filter(
          (key) => before.has(key) && topOf(key) >= 0 && topOf(key) < view,
        );
        expect(read.length).toBeGreaterThan(0);
        for (const key of read)
          expect(topOf(key) - before.get(key)!, `${key}, step ${step}`).toBe(
            scrollsAtOnce * 120,
          );
        const shown = topOf(read[0]!);
        if (step % 10 === 0) {
          await pass(300);
          expect(topOf(read[0]!)).toBeCloseTo(shown, 0);
        }
      }
    }
  });

  it('moves nothing that is read when a message measures itself as those above it are taken out', () => {
    for (let i = 0; i < 60; i++) heights.set(`m${i}`, i % 2 === 0 ? 40 : 1500);
    show(itemsOf(0, 60), { children: drawMeasuring });
    for (let top = endTop(); top > endTop() - 9000; top -= 120) wheelTo(top);
    for (let i = 0; i < 70; i++) {
      const to = scroller().scrollTop + 120;
      wheelTo(to);
      expect(scroller().scrollTop, `step ${i}`).toBeCloseTo(
        Math.min(to, endTop()),
        0,
      );
    }
  });

  it('keeps its end in view as the view gets shorter, and stays put for a reader further up', async () => {
    const items = itemsOf(0, 50);
    show(items);
    view = VIEW - 300;
    show(items);
    expect(atEnd()).toBe(true);
    wheelTo(1000);
    await settle();
    const shown = topOf('m10');
    view = VIEW;
    show(items);
    expect(topOf('m10')).toBe(shown);
  });

  it('never moves as a reply grows, for a reader further up, and follows again at the end', async () => {
    const items = itemsOf(0, 50);
    show(items);
    wheelTo(endTop() - 300);
    const shown = topOf('m47');
    heights.set('m49', 900);
    show([...items]);
    expect(topOf('m47')).toBe(shown);
    wheelTo(endTop());
    heights.set('m49', 1200);
    show([...items]);
    await settle();
    expect(atEnd()).toBe(true);
  });

  it('leaves the end for a scroll the page has not told of yet', () => {
    const items = itemsOf(0, 50);
    show(items);
    act(() => void scroller().dispatchEvent(new Event('wheel')));
    const top = scroller().scrollTop - 300;
    scroller().scrollTop = top;
    show([...items]);
    expect(scroller().scrollTop).toBe(top);
  });

  it('asks for older messages near the top, once for each first message, and keeps the view as they arrive', async () => {
    const onOlder = vi.fn(() => Promise.resolve());
    show(itemsOf(100, 130), { hasOlder: true, onOlder });
    wheelTo(1000);
    expect(onOlder).not.toHaveBeenCalled();
    wheelTo(120);
    wheelTo(121);
    expect(onOlder).toHaveBeenCalledTimes(1);
    const [first] = drawnKeys().filter((key) => topOf(key) > 0);
    const shown = topOf(first!);
    for (let i = 50; i < 100; i++) heights.set(`m${i}`, 60 + (i % 7) * 30);
    show(itemsOf(50, 130), { hasOlder: true, onOlder });
    expect(topOf(first!)).toBe(shown);
    await settle();
    expect(topOf(first!)).toBeCloseTo(shown);
    wheelTo(scroller().scrollTop - 400);
    expect(drawnKeys()).toContain('m99');
    expect(topOf(first!)).toBeCloseTo(shown + 400);
  });

  it('glides a sent message to the middle, leaves room for the reply, and follows it from the bottom on', async () => {
    const items = itemsOf(0, 50);
    show(items, { pinned: null });
    heights.set('sent', 60);
    const sent = sentAfter(items);
    show(sent, { pinned: 'sent' });
    const begins = topOf('sent');
    expect(begins).toBeGreaterThan(MIDDLE);
    await pass(100);
    expect(topOf('sent')).toBeLessThan(begins);
    expect(topOf('sent')).toBeGreaterThan(MIDDLE);
    await settle();
    expect(topOf('sent')).toBeCloseTo(MIDDLE, 0);
    const withReply = [...sent, { id: 'reply', text: 'Hi' }];
    for (const height of [20, 100, 150]) {
      heights.set('reply', height);
      show([...withReply], { pinned: 'sent' });
      expect(topOf('sent')).toBeCloseTo(MIDDLE, 0);
      expect(jump()).toBe(null);
    }
    for (const height of [600, 2000]) {
      heights.set('reply', height);
      show([...withReply], { pinned: 'sent' });
      expect(atEnd()).toBe(true);
    }
    wheelTo(endTop() - 300);
    const { scrollTop } = scroller();
    heights.set('reply', 2400);
    show([...withReply], { pinned: 'sent' });
    expect(scroller().scrollTop).toBe(scrollTop);
  });

  it('puts a message sent from far up in the middle, also when the view grows as the keyboard goes', async () => {
    view = 300;
    const items = itemsOf(0, 300);
    show(items, { pinned: null });
    wheelTo(3000);
    heights.set('sent', 60);
    show(sentAfter(items), { pinned: 'sent' });
    await pass(50);
    view = VIEW;
    show(sentAfter(items), { pinned: 'sent' });
    await settle();
    expect(topOf('sent')).toBeCloseTo(MIDDLE, 0);
  });

  it('puts it at the same place while the screen it is on is drawn smaller', async () => {
    const items = itemsOf(0, 50);
    drawnAt = 0.5;
    show(items, { pinned: null });
    heights.set('sent', 60);
    show(sentAfter(items), { pinned: 'sent' });
    await settle();
    drawnAt = 1;
    expect(topOf('sent')).toBeCloseTo(MIDDLE, 0);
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
      if (at !== null) wheelTo(at);
      show(items);
      const { scrollTop } = scroller();
      view = 0;
      show(items);
      view = VIEW;
      scrollAlone(0);
      show(items);
      expect(scroller().scrollTop).toBe(scrollTop);
    },
  );

  it('glides to the end on the button from far up, and stays there as more arrives', async () => {
    const items = itemsOf(0, 200);
    show(items);
    wheelTo(3000);
    act(() => jump()!.click());
    await pass(50);
    const left = endTop() - scroller().scrollTop;
    expect(left).toBeGreaterThan(0);
    expect(left).toBeLessThanOrEqual(VIEW);
    await settle();
    expect(atEnd()).toBe(true);
    expect(jump()).toBe(null);
    heights.set('m199', 900);
    show([...items]);
    expect(atEnd()).toBe(true);
  });

  it('gets to the end and stays, though the momentum of a flick goes on over the button', async () => {
    const items = itemsOf(0, 200);
    show(items);
    act(() => void touch('touchstart'));
    scrollAlone(9000);
    act(() => void touch('touchend'));
    scrollAlone(8900);
    act(() => jump()!.click());
    for (let frame = 1; frame < 60; frame++) {
      scrollAlone(8900 - frame * 20);
      await pass(16);
    }
    await settle();
    expect(atEnd()).toBe(true);
    heights.set('m199', 900);
    show([...items]);
    expect(atEnd()).toBe(true);
  });

  it.each(['touchstart', 'wheel'])(
    'stops a glide at once on %s, and stays there',
    async (type) => {
      const items = itemsOf(0, 200);
      show(items);
      wheelTo(3000);
      act(() => jump()!.click());
      await pass(80);
      act(() => {
        if (type === 'wheel') scroller().dispatchEvent(new Event('wheel'));
        else touch('touchstart');
      });
      const { scrollTop } = scroller();
      await settle();
      expect(scroller().scrollTop).toBe(scrollTop);
      expect(atEnd()).toBe(false);
    },
  );

  it('does not glide with motion reduced', () => {
    setReduceMotion('on');
    show(itemsOf(0, 200));
    wheelTo(3000);
    act(() => jump()!.click());
    expect(atEnd()).toBe(true);
  });

  it('says that there is a new reply only when one came while the reader was up', () => {
    const items = itemsOf(0, 200);
    show(items);
    wheelTo(3000);
    const before = jump()!.getAttribute('aria-label');
    heights.set('m199', 300);
    show([...items]);
    expect(jump()!.getAttribute('aria-label')).toBe(before);
    show(itemsOf(0, 201));
    expect(jump()!.getAttribute('aria-label')).not.toBe(before);
    wheelTo(endTop());
    wheelTo(3000);
    expect(jump()!.getAttribute('aria-label')).toBe(before);
  });

  it('keeps what is slow to load a little longer, then lets it go and has it back before it is seen', () => {
    const items = itemsOf(0, 200);
    const keeps = ({ id }: Item) => id === 'm100';
    const isLoaded = () => drawnKeys().includes('m100');
    show(items, { keeps });
    expect(isLoaded()).toBe(false);
    wheelTo(8700 + 700);
    show([...items], { keeps });
    wheelTo(10_000);
    expect(isLoaded()).toBe(true);
    wheelTo(11_000);
    expect(drawnKeys()).not.toContain('m101');
    expect(isLoaded()).toBe(true);
    wheelTo(15_000);
    expect(isLoaded()).toBe(false);
  });

  it('remembers every height when the same chat is opened again', () => {
    for (let i = 0; i < 100; i++) heights.set(`m${i}`, 40 + ((i * 37) % 400));
    show(itemsOf(0, 100), { id: 'a chat' });
    for (let top = endTop(); top > 0; top -= 200) wheelTo(top);
    wheelTo(0);
    act(() => root.render(null));
    show(itemsOf(0, 100), { id: 'a chat' });
    const all = itemsOf(0, 100).reduce((sum, { id }) => sum + heightOf(id), 0);
    expect(scroller().scrollHeight).toBeCloseTo(all + LEAD + FOOT);
  });

  it('keeps what is read in place when a message grows or shrinks by itself', () => {
    show(itemsOf(0, 200));
    wheelTo(8000);
    const shown = topOf('m80');
    for (const [key, height] of [
      ['m78', 300],
      ['m83', 500],
      ['m78', 20],
    ] as const) {
      resizeAlone(key, height);
      expect(topOf('m80'), `${key} is ${height}`).toBeCloseTo(shown);
    }
  });

  it('stays at the end, with nothing blank, when a message grows and shrinks by itself', () => {
    show(itemsOf(0, 200));
    for (const height of [400, 100]) {
      resizeAlone('m199', height);
      expect(atEnd()).toBe(true);
      expect(topOf('m199')).toBeCloseTo(VIEW - FOOT - height);
    }
  });

  it.each([12, 1000])(
    'glides a sent message up from where it comes in, with %i before it',
    async (count) => {
      for (let i = 0; i < count; i++)
        heights.set(`m${i}`, 40 + ((i * 37) % 400));
      heights.set('sent', 60);
      view = 400;
      const items = itemsOf(0, count);
      show(items, { pinned: null });
      for (let up = 200; up < 3000; up += 200) wheelTo(endTop() - up);
      wheelTo(endTop());
      await settle();
      const last = `m${count - 1}`;
      const before = topOf(last);
      show(sentAfter(items), { pinned: 'sent' });
      expect(topOf(last)).toBeCloseTo(before, 0);
      await pass(40);
      const gone = topOf('sent');
      view = VIEW;
      resized();
      expect(Math.abs(topOf('sent') - gone)).toBeLessThan(1);
      let top = topOf('sent');
      expect(top).toBeGreaterThan(MIDDLE + 50);
      for (let frame = 0; frame < 60; frame++) {
        await pass(16);
        expect(topOf('sent'), `frame ${frame}`).toBeLessThanOrEqual(top + 0.5);
        top = topOf('sent');
      }
      expect(top).toBeCloseTo(MIDDLE, 0);
    },
  );

  it('leaves the end for a scroll that is not its own, such as find in page or a selection that is dragged', async () => {
    const items = itemsOf(0, 200);
    show(items);
    await settle();
    scrollAlone(9000);
    await settle();
    heights.set('m199', 900);
    show([...items]);
    expect(scroller().scrollTop).toBe(9000);
    scrollAlone(endTop());
    heights.set('m199', 1200);
    show([...items]);
    await settle();
    await settle();
    expect(atEnd()).toBe(true);
  });

  it('lets a reader scroll up slowly while a reply grows', () => {
    const items = itemsOf(0, 200);
    show(items);
    for (let step = 1; step <= 20; step++) {
      const to = scroller().scrollTop - 5;
      wheelTo(to);
      heights.set('m199', 100 + step * 30);
      show([...items]);
      expect(scroller().scrollTop, `step ${step}`).toBe(to);
    }
  });

  it('follows on when the last of a scroll down arrives as the reply grows', async () => {
    const items = itemsOf(0, 200);
    show(items);
    await settle();
    wheelTo(endTop() - 300);
    wheelTo(endTop());
    for (let step = 1; step <= 5; step++) {
      heights.set('m199', 100 + step * 40);
      show([...items]);
      wheelTo(scroller().scrollTop + 2);
    }
    await settle();
    expect(atEnd()).toBe(true);
  });

  it('follows on when an iPhone bounces back from its end as the reply grows', async () => {
    const items = itemsOf(0, 200);
    show(items);
    await settle();
    const end = endTop();
    bounce = 80;
    act(() => void touch('touchstart'));
    scrollAlone(end + 20);
    scrollAlone(end + 60);
    act(() => void touch('touchend'));
    heights.set('m199', 400);
    show([...items]);
    for (const past of [40, 20, 5, 0]) scrollAlone(end + past);
    bounce = 0;
    await settle();
    expect(atEnd()).toBe(true);
  });

  it('never sets the scroll while a finger is down, and goes on with the end once it is up', async () => {
    const items = itemsOf(0, 200);
    show(items);
    act(() => void touch('touchstart'));
    const { scrollTop } = scroller();
    const shown = topOf('m197');
    heights.set('m199', 400);
    heights.set('m192', 300);
    show([...items]);
    expect(scroller().scrollTop).toBe(scrollTop);
    expect(topOf('m197')).toBeCloseTo(shown);
    act(() => void touch('touchend'));
    await settle();
    expect(atEnd()).toBe(true);
    expect(topOf('m199')).toBeCloseTo(VIEW - FOOT - 400, 0);
  });

  it('leaves no room behind once the sent message is taken back', async () => {
    const items = itemsOf(0, 50);
    show(items, { pinned: null });
    heights.set('sent', 60);
    show(sentAfter(items), { pinned: 'sent' });
    await settle();
    show(items, { pinned: 'sent' });
    await settle();
    expect(atEnd()).toBe(true);
    expect(topOf('m49')).toBeCloseTo(VIEW - FOOT - 100, 0);
  });
});
