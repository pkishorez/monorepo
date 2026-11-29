// @vitest-environment jsdom
import { act } from 'react';
import type { ReactNode } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Tabs, TabsList, TabsPanel, TabsPanels, TabsTab } from '../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
Element.prototype.getAnimations ??= () => [];

/*
 * Tabs draws UI SDK's tabs in the tokens, with a pill under the selected
 * tab. In `TabsPanels` every panel is drawn side by side, inert unless
 * selected; a swipe that comes to rest on a panel selects its tab, a
 * press on a tab scrolls to its panel, and the pill sits wherever the
 * panels are, even between two tabs. jsdom has no layout, so each test
 * gives the elements the sizes it needs.
 */

let host: HTMLDivElement;
let root: Root;
const scrollTo = vi.fn(function (this: HTMLElement, options: ScrollToOptions) {
  this.scrollLeft = options.left ?? this.scrollLeft;
});

beforeEach(() => {
  scrollTo.mockImplementation(function (this: HTMLElement, options) {
    this.scrollLeft = options.left ?? this.scrollLeft;
  });
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  HTMLElement.prototype.scrollTo = scrollTo as never;
  scrollTo.mockClear();
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  vi.useRealTimers();
});

const sized = (element: Element, sizes: Record<string, number>) => {
  for (const [name, value] of Object.entries(sizes))
    Object.defineProperty(element, name, { value, configurable: true });
};

const tabsOf = () => [...host.querySelectorAll<HTMLElement>('[role="tab"]')];
const panelsOf = () => [
  ...host.querySelectorAll<HTMLElement>('[role="tabpanel"]'),
];
const indicator = () =>
  host.querySelector('[data-slot="tabs-indicator"]') as HTMLElement;
const viewport = () =>
  host.querySelector('[data-slot="tabs-panels"]') as HTMLElement;

// What the glide to a pressed tab runs on.
const CLOCK = [
  'setTimeout',
  'clearTimeout',
  'requestAnimationFrame',
  'cancelAnimationFrame',
  'performance',
] as const;

// A finger landing on or leaving the panels, as the browser tells it.
const touch = (type: 'touchstart' | 'touchend') =>
  act(() => {
    const event = Object.assign(new Event(type), {
      touches: type === 'touchstart' ? [{}] : [],
    });
    viewport().dispatchEvent(event);
  });

const draw = (node: ReactNode) => act(() => root.render(node));

const Swiping = ({ onValueChange }: { onValueChange?: () => void }) => (
  <Tabs defaultValue="one" onValueChange={onValueChange}>
    <TabsList aria-label="Project">
      <TabsTab value="one">One</TabsTab>
      <TabsTab value="two">Two</TabsTab>
      <TabsTab value="three">Three</TabsTab>
    </TabsList>
    <TabsPanels>
      <TabsPanel value="one">First</TabsPanel>
      <TabsPanel value="two">Second</TabsPanel>
      <TabsPanel value="three">Third</TabsPanel>
    </TabsPanels>
  </Tabs>
);

// Gives the panels a 300px window and the tabs their places in the list.
const lay = () => {
  sized(viewport(), { clientWidth: 300 });
  tabsOf().forEach((tab, index) =>
    sized(tab, { offsetLeft: 4 + index * 100, offsetWidth: 100 }),
  );
};

const scroll = (left: number) =>
  act(() => {
    viewport().scrollLeft = left;
    viewport().dispatchEvent(new Event('scroll'));
  });

describe('Tabs', () => {
  it('tints and underlines the selected tab by default, with tabs 44px tall under a thumb', () => {
    draw(<Swiping />);
    const list = host.querySelector('[role="tablist"]')!;
    expect(list.getAttribute('data-variant')).toBe('line');
    expect(indicator().getAttribute('aria-hidden')).toBe('true');
    const mark = indicator().className.split(' ');
    for (const name of ['bg-muted', 'after:h-0.5', 'after:bg-foreground'])
      expect(mark).toContain(name);
    const classes = tabsOf()[0]!.className.split(' ');
    for (const name of ['h-11', 'pointer-fine:h-9'])
      expect(classes).toContain(name);
  });

  it('draws a pill in a track for a view switcher, with a 44px target under a thumb', () => {
    draw(
      <Tabs defaultValue="day">
        <TabsList aria-label="View" variant="pill">
          <TabsTab value="day">Day</TabsTab>
        </TabsList>
      </Tabs>,
    );
    expect(indicator().className.split(' ')).toContain('bg-background');
    const classes = tabsOf()[0]!.className.split(' ');
    for (const name of [
      'h-10',
      'pointer-fine:h-8',
      'after:-inset-y-0.5',
      'pointer-fine:after:hidden',
    ])
      expect(classes).toContain(name);
  });

  it('says a panel with nothing in it has no content, or what the app says instead', () => {
    draw(
      <Tabs defaultValue="one">
        <TabsList aria-label="Project">
          <TabsTab value="one">One</TabsTab>
          <TabsTab value="two">Two</TabsTab>
        </TabsList>
        <TabsPanels>
          <TabsPanel value="one" />
          <TabsPanel value="two" empty="Rien ici" />
        </TabsPanels>
      </Tabs>,
    );
    const [one, two] = panelsOf();
    expect(one!.textContent).toContain('No content available');
    expect(two!.textContent).toBe('Rien ici');
  });

  it('scrolls a row of tabs that don’t fit with the swipe, keeping the mark in its middle', () => {
    draw(<Swiping />);
    lay();
    const list = host.querySelector<HTMLElement>('[role="tablist"]')!;
    sized(list, { scrollWidth: 400, clientWidth: 200 });
    // Halfway, the row is halfway from where it was, 0, to the second
    // tab in its middle: 104px + 50px - 100px.
    scroll(150);
    expect(list.scrollLeft).toBe(27);
    scroll(300);
    expect(list.scrollLeft).toBe(54);
  });

  it('keeps the row following tab after tab when the browser never says the scroll ended', () => {
    vi.useFakeTimers();
    draw(<Swiping />);
    lay();
    const list = host.querySelector<HTMLElement>('[role="tablist"]')!;
    sized(list, { scrollWidth: 400, clientWidth: 200 });
    // One unbroken swipe across every panel, with no rest between.
    for (const left of [100, 200, 300, 400, 500, 600]) scroll(left);
    // The third tab in the row's middle: 204px + 50px - 100px.
    expect(list.scrollLeft).toBe(154);
  });

  it('moves a row scrolled by hand straight on to a pressed tab, never back to the one it leaves', () => {
    // A still clock: the glide never runs, so each frame can be played.
    vi.useFakeTimers({ toFake: [...CLOCK] });
    draw(<Swiping />);
    lay();
    const list = host.querySelector<HTMLElement>('[role="tablist"]')!;
    sized(list, { scrollWidth: 400, clientWidth: 200 });
    list.scrollLeft = 150;
    // The panels stay put as the press asks, so each frame can be played.
    scrollTo.mockImplementation(() => undefined);
    act(() => tabsOf()[2]!.click());
    expect(list.scrollLeft).toBe(150);
    // Halfway to the third tab, whose middle is at 154px.
    scroll(300);
    expect(list.scrollLeft).toBe(152);
    scroll(600);
    expect(list.scrollLeft).toBe(154);
  });

  it('shows one panel at a time on its own, and a press selects another', () => {
    draw(
      <Tabs defaultValue="one">
        <TabsList aria-label="Project">
          <TabsTab value="one">One</TabsTab>
          <TabsTab value="two">Two</TabsTab>
        </TabsList>
        <TabsPanel value="one">First</TabsPanel>
        <TabsPanel value="two">Second</TabsPanel>
      </Tabs>,
    );
    expect(panelsOf().map((panel) => panel.textContent)).toEqual(['First']);
    act(() => tabsOf()[1]!.click());
    expect(tabsOf()[1]!.getAttribute('aria-selected')).toBe('true');
    expect(panelsOf().map((panel) => panel.textContent)).toEqual(['Second']);
  });

  it('draws every panel in TabsPanels, never hidden, and inert unless selected', () => {
    draw(<Swiping />);
    const panels = panelsOf();
    expect(panels).toHaveLength(3);
    expect(panels.map((panel) => panel.hasAttribute('hidden'))).toEqual([
      false,
      false,
      false,
    ]);
    expect(panels.map((panel) => panel.hasAttribute('inert'))).toEqual([
      false,
      true,
      true,
    ]);
  });

  it('selects the tab of the panel a swipe comes to rest on', () => {
    vi.useFakeTimers();
    const onValueChange = vi.fn();
    draw(<Swiping onValueChange={onValueChange} />);
    lay();
    scroll(300);
    act(() => {
      viewport().dispatchEvent(new Event('scrollend'));
      vi.advanceTimersByTime(200);
    });
    expect(tabsOf()[1]!.getAttribute('aria-selected')).toBe('true');
    expect(onValueChange).toHaveBeenCalledWith('two', expect.anything());
    expect(panelsOf().map((panel) => panel.hasAttribute('inert'))).toEqual([
      true,
      false,
      true,
    ]);
  });

  it('springs to the panel of a pressed tab from still, with the browser’s snap off until it lands', () => {
    vi.useFakeTimers({ toFake: [...CLOCK] });
    draw(<Swiping />);
    lay();
    act(() => tabsOf()[2]!.click());
    const style = viewport().style;
    expect(style.getPropertyValue('scroll-snap-type')).toBe('none');
    // From still, the spring starts gently, and is nearly there 250ms on.
    // It starts on its first frame, 16ms after the press.
    act(() => vi.advanceTimersByTime(48));
    expect(viewport().scrollLeft).toBeLessThan(100);
    act(() => vi.advanceTimersByTime(218));
    expect(viewport().scrollLeft).toBeGreaterThan(560);
    act(() => vi.advanceTimersByTime(600));
    expect(viewport().scrollLeft).toBe(600);
    expect(style.getPropertyValue('scroll-snap-type')).toBe('');
  });

  it('never selects a tab while a finger holds the panels still mid-swipe', () => {
    vi.useFakeTimers({ toFake: [...CLOCK] });
    draw(<Swiping />);
    lay();
    touch('touchstart');
    scroll(200);
    act(() => vi.advanceTimersByTime(400));
    expect(tabsOf()[0]!.getAttribute('aria-selected')).toBe('true');
    touch('touchend');
    act(() => vi.advanceTimersByTime(200));
    expect(tabsOf()[1]!.getAttribute('aria-selected')).toBe('true');
  });

  it('stops the spring where it is when a finger takes the panels', () => {
    vi.useFakeTimers({ toFake: [...CLOCK] });
    draw(<Swiping />);
    lay();
    act(() => tabsOf()[2]!.click());
    act(() => vi.advanceTimersByTime(50));
    const at = viewport().scrollLeft;
    act(() => {
      viewport().dispatchEvent(new Event('pointerdown'));
      vi.advanceTimersByTime(300);
    });
    expect(viewport().scrollLeft).toBe(at);
    expect(viewport().style.getPropertyValue('scroll-snap-type')).toBe('');
  });

  it('puts the mark between two tabs halfway through a swipe, and splits both labels at its edges', () => {
    draw(<Swiping />);
    lay();
    scroll(150);
    expect(indicator().style.translate).toBe('54px 0');
    expect(indicator().style.width).toBe('100px');
    expect(indicator().hasAttribute('data-visible')).toBe(true);
    // The mark covers 54px to 154px: the right half of the first tab
    // (4px to 104px) and the left half of the second (104px to 204px).
    const insets = tabsOf().map((tab) => [
      tab.style.getPropertyValue('--tab-clip-left'),
      tab.style.getPropertyValue('--tab-clip-right'),
    ]);
    expect(insets).toEqual([
      ['50px', '-50px'],
      ['-50px', '50px'],
      ['-150px', '150px'],
    ]);
  });

  it('draws each label again, hidden from screen readers, in the selected color and clipped', () => {
    draw(<Swiping />);
    const tab = tabsOf()[0]!;
    const copy = tab.querySelector('[data-slot="tabs-tab-selected"]')!;
    expect(copy.getAttribute('aria-hidden')).toBe('true');
    expect(copy.textContent).toBe('One');
    expect(copy.className).toContain('[clip-path:inset(');
    expect(copy.className.split(' ')).toContain('text-foreground');
  });

  it('lights the selected tab with a primary pill, its label in the primary’s text color', () => {
    draw(
      <Tabs defaultValue="day">
        <TabsList aria-label="View" variant="highlight">
          <TabsTab value="day">Day</TabsTab>
        </TabsList>
      </Tabs>,
    );
    expect(indicator().className.split(' ')).toContain('bg-primary');
    const copy = tabsOf()[0]!.querySelector('[data-slot="tabs-tab-selected"]')!;
    expect(copy.className.split(' ')).toContain('text-primary-foreground');
  });

  it('fades the row out at an end with tabs past it, by as much as is left, up to 24px', () => {
    draw(<Swiping />);
    const list = host.querySelector<HTMLElement>('[role="tablist"]')!;
    sized(list, { scrollWidth: 400, clientWidth: 200 });
    act(() => {
      list.scrollLeft = 10;
      list.dispatchEvent(new Event('scroll'));
    });
    expect(list.style.getPropertyValue('--tabs-fade-left')).toBe('10px');
    expect(list.style.getPropertyValue('--tabs-fade-right')).toBe('24px');
    act(() => {
      list.scrollLeft = 200;
      list.dispatchEvent(new Event('scroll'));
    });
    expect(list.style.getPropertyValue('--tabs-fade-left')).toBe('24px');
    expect(list.style.getPropertyValue('--tabs-fade-right')).toBe('0px');
  });

  it('scrolls the row of tabs sideways only, never up and down', () => {
    for (const variant of ['line', 'pill', 'highlight'] as const) {
      draw(
        <Tabs defaultValue="one">
          <TabsList aria-label="View" variant={variant}>
            <TabsTab value="one">One</TabsTab>
          </TabsList>
        </Tabs>,
      );
      const list = host.querySelector('[role="tablist"]')!.className.split(' ');
      expect(list).toContain('overflow-x-auto');
      expect(list).toContain('overflow-y-hidden');
    }
  });

  it('stops the panels and the row at their ends, with no rubber band past them', () => {
    draw(<Swiping />);
    expect(viewport().className.split(' ')).toContain('overscroll-x-none');
    expect(
      host.querySelector('[role="tablist"]')!.className.split(' '),
    ).toContain('overscroll-x-none');
  });

  it('follows the scroll frame by frame, so nothing transitions, while panels swipe', () => {
    draw(<Swiping />);
    lay();
    scroll(0);
    const list = host.querySelector('[role="tablist"]')!;
    expect(list.hasAttribute('data-tracking')).toBe(true);
    expect(indicator().className).toContain(
      'group-data-tracking/tabs-list:transition-none',
    );
  });

  it('moves the pill to a pressed tab with no panels to swipe', () => {
    draw(
      <Tabs defaultValue="one">
        <TabsList aria-label="View">
          <TabsTab value="one">One</TabsTab>
          <TabsTab value="two">Two</TabsTab>
        </TabsList>
      </Tabs>,
    );
    tabsOf().forEach((tab, index) =>
      sized(tab, { offsetLeft: 4 + index * 80, offsetWidth: 80 }),
    );
    act(() => tabsOf()[1]!.click());
    expect(indicator().style.translate).toBe('84px 0');
    expect(indicator().style.width).toBe('80px');
  });

  it('adds an app’s class last, so it wins', () => {
    draw(
      <Tabs defaultValue="one">
        <TabsList aria-label="View" className="w-full">
          <TabsTab value="one" className="flex-1">
            One
          </TabsTab>
        </TabsList>
      </Tabs>,
    );
    expect(host.querySelector('[data-slot="tabs-frame"]')!.className).toMatch(
      /w-full$/,
    );
    expect(tabsOf()[0]!.className).toMatch(/flex-1$/);
  });
});
