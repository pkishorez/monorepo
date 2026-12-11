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

const Swiping = ({
  onValueChange,
  variant,
}: {
  onValueChange?: () => void;
  variant?: 'line';
}) => (
  <Tabs defaultValue="one" onValueChange={onValueChange}>
    <TabsList aria-label="Project" {...(variant && { variant })}>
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
  it('draws a round pill in a round track by default', () => {
    draw(<Swiping />);
    const list = host.querySelector('[role="tablist"]')!;
    expect(list.getAttribute('data-variant')).toBe('pill');
    expect(indicator().className.split(' ')).toContain('rounded-full');
    expect(tabsOf()[0]!.className.split(' ')).toContain('rounded-full');
  });

  it('tints and underlines the selected tab as a line, with tabs 44px tall under a thumb', () => {
    draw(<Swiping variant="line" />);
    const list = host.querySelector('[role="tablist"]')!;
    expect(list.getAttribute('data-variant')).toBe('line');
    expect(indicator().getAttribute('aria-hidden')).toBe('true');
    const mark = indicator().className.split(' ');
    for (const name of ['bg-muted', 'after:h-0.5', 'after:bg-foreground'])
      expect(mark).toContain(name);
    const classes = tabsOf()[0]!.className.split(' ');
    for (const name of ['h-control', 'pointer-fine:px-3'])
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
      'h-control-sm',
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

  it('slides to the panel of a pressed tab, never past it, with the browser’s snap off until it lands', () => {
    vi.useFakeTimers({ toFake: [...CLOCK] });
    draw(<Swiping />);
    lay();
    act(() => tabsOf()[2]!.click());
    const style = viewport().style;
    expect(style.getPropertyValue('scroll-snap-type')).toBe('none');
    // It starts on its first frame, 16ms after the press, fast, and
    // slows to a stop on the panel 200ms on, every frame nearer than the
    // last and none past it: no bounce.
    const seen: number[] = [];
    for (let frame = 0; frame < 20; frame++) {
      act(() => vi.advanceTimersByTime(16));
      seen.push(viewport().scrollLeft);
    }
    expect(seen[2]).toBeGreaterThan(150);
    expect(seen.every((left, at) => at === 0 || left >= seen[at - 1]!)).toBe(
      true,
    );
    expect(Math.max(...seen)).toBe(600);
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

  it('lets a finger take a panel as it swipes in, not only the selected one', () => {
    draw(<Swiping />);
    lay();
    scroll(200);
    const [one, two, three] = panelsOf();
    expect(one!.hasAttribute('inert')).toBe(false);
    expect(two!.hasAttribute('inert')).toBe(false);
    expect(three!.hasAttribute('inert')).toBe(true);
  });

  it('stops the slide where it is when a mouse takes the panels', () => {
    vi.useFakeTimers({ toFake: [...CLOCK] });
    draw(<Swiping />);
    lay();
    act(() => tabsOf()[2]!.click());
    act(() => vi.advanceTimersByTime(50));
    const at = viewport().scrollLeft;
    act(() => {
      viewport().dispatchEvent(
        Object.assign(new Event('pointerdown'), { pointerType: 'mouse' }),
      );
      vi.advanceTimersByTime(300);
    });
    expect(viewport().scrollLeft).toBe(at);
    expect(viewport().style.getPropertyValue('scroll-snap-type')).toBe('');
  });

  describe('swiping on a touch screen', () => {
    // A finger on the panels at x and y, 16ms after the last, as it moves
    // frame by frame; `wait` adds a pause. jsdom doesn't say when the
    // panels scroll, as the browser does, so it says so after each.
    let clock = 0;
    const finger = (
      type: 'touchstart' | 'touchmove' | 'touchend',
      x: number,
      y = 100,
      wait = 0,
    ) =>
      act(() => {
        clock += 16 + wait;
        vi.advanceTimersByTime(16 + wait);
        const place = { identifier: 1, clientX: x, clientY: y };
        const event = Object.assign(new Event(type, { bubbles: true }), {
          touches: type === 'touchend' ? [] : [place],
          changedTouches: [place],
        });
        Object.defineProperty(event, 'timeStamp', { value: clock });
        panelsOf()[0]!.dispatchEvent(event);
        viewport().dispatchEvent(new Event('scroll'));
      });
    const touchScreen = () => {
      vi.useFakeTimers({ toFake: [...CLOCK] });
      draw(<Swiping />);
      lay();
      sized(viewport(), { clientWidth: 300, scrollWidth: 900 });
    };
    const selected = () =>
      tabsOf().findIndex((tab) => tab.getAttribute('aria-selected') === 'true');

    it('leaves the browser only up and down and a pinch, on the panels and in each', () => {
      draw(<Swiping />);
      for (const element of [viewport(), ...panelsOf()])
        expect(element.className.split(' ')).toContain(
          '[touch-action:pan-y_pinch-zoom]',
        );
    });

    it('leaves a swipe past the first panel to a Gesture Zone, such as a sidebar’s', () => {
      touchScreen();
      finger('touchstart', 100);
      finger('touchmove', 110);
      finger('touchmove', 200);
      finger('touchend', 200);
      act(() => vi.advanceTimersByTime(232));
      expect(viewport().scrollLeft).toBe(0);
      expect(viewport().style.getPropertyValue('scroll-snap-type')).toBe('');
    });

    it('keeps the browser from scrolling the panels it moves', () => {
      touchScreen();
      finger('touchstart', 250);
      const move = Object.assign(
        new Event('touchmove', { bubbles: true, cancelable: true }),
        {
          touches: [{ identifier: 1, clientX: 200, clientY: 100 }],
          changedTouches: [{ identifier: 1, clientX: 200, clientY: 100 }],
        },
      );
      act(() => panelsOf()[0]!.dispatchEvent(move));
      expect(move.defaultPrevented).toBe(true);
    });

    it('moves the panels with the finger, the mark with them, and never past the first', () => {
      touchScreen();
      finger('touchstart', 250);
      finger('touchmove', 240);
      finger('touchmove', 150);
      expect(viewport().scrollLeft).toBe(90);
      expect(viewport().style.getPropertyValue('scroll-snap-type')).toBe(
        'none',
      );
      expect(indicator().style.translate).toBe('34px 0');
      finger('touchmove', 400);
      expect(viewport().scrollLeft).toBe(0);
    });

    it('slides on to the nearest panel in 200ms when let go, and selects its tab', () => {
      touchScreen();
      finger('touchstart', 250);
      finger('touchmove', 240);
      finger('touchmove', 60);
      finger('touchend', 60, 100, 100);
      expect(selected()).toBe(0);
      act(() => vi.advanceTimersByTime(232));
      expect(viewport().scrollLeft).toBe(300);
      expect(selected()).toBe(1);
      expect(viewport().style.getPropertyValue('scroll-snap-type')).toBe('');
    });

    it('springs back when let go short of halfway', () => {
      touchScreen();
      finger('touchstart', 250);
      finger('touchmove', 240);
      finger('touchmove', 200);
      finger('touchend', 200, 100, 100);
      act(() => vi.advanceTimersByTime(232));
      expect(viewport().scrollLeft).toBe(0);
      expect(selected()).toBe(0);
    });

    it('goes on to the next panel on a flick, however little of it is in view', () => {
      touchScreen();
      finger('touchstart', 250);
      finger('touchmove', 240);
      finger('touchmove', 200);
      finger('touchend', 200);
      act(() => vi.advanceTimersByTime(232));
      expect(viewport().scrollLeft).toBe(300);
      expect(selected()).toBe(1);
    });

    it('leaves up and down to the browser, even while the panels slide', () => {
      touchScreen();
      act(() => tabsOf()[1]!.click());
      act(() => vi.advanceTimersByTime(50));
      finger('touchstart', 150, 100);
      finger('touchmove', 152, 60);
      finger('touchmove', 150, 20);
      finger('touchend', 150, 20);
      act(() => vi.advanceTimersByTime(232));
      expect(viewport().scrollLeft).toBe(300);
      expect(selected()).toBe(1);
    });

    it('takes the panels where they are mid-slide once the finger moves them sideways', () => {
      touchScreen();
      act(() => tabsOf()[2]!.click());
      act(() => vi.advanceTimersByTime(50));
      finger('touchstart', 150);
      finger('touchmove', 160);
      const at = viewport().scrollLeft;
      finger('touchmove', 170);
      act(() => vi.advanceTimersByTime(300));
      expect(viewport().scrollLeft).toBe(at - 10);
    });
  });

  it('takes the panels back to the selected tab when it is pressed mid-swipe', () => {
    vi.useFakeTimers({ toFake: [...CLOCK] });
    const onValueChange = vi.fn();
    draw(<Swiping onValueChange={onValueChange} />);
    lay();
    // A swipe toward Two, let go a third of the way, still moving.
    touch('touchstart');
    scroll(100);
    touch('touchend');
    act(() => tabsOf()[0]!.click());
    act(() => vi.advanceTimersByTime(1000));
    expect(viewport().scrollLeft).toBe(0);
    expect(tabsOf()[0]!.getAttribute('aria-selected')).toBe('true');
    expect(onValueChange).not.toHaveBeenCalled();
  });

  it('slides to a tab pressed mid-swipe, even past halfway to its panel', () => {
    vi.useFakeTimers({ toFake: [...CLOCK] });
    draw(<Swiping />);
    lay();
    // Let go most of the way to Two, as a snap might still carry it back.
    touch('touchstart');
    scroll(200);
    touch('touchend');
    act(() => tabsOf()[1]!.click());
    expect(viewport().style.getPropertyValue('scroll-snap-type')).toBe('none');
    act(() => vi.advanceTimersByTime(1000));
    expect(viewport().scrollLeft).toBe(300);
    expect(tabsOf()[1]!.getAttribute('aria-selected')).toBe('true');
  });

  it('leaves panels at rest alone when their own tab is pressed', () => {
    vi.useFakeTimers({ toFake: [...CLOCK] });
    draw(<Swiping />);
    lay();
    act(() => tabsOf()[0]!.click());
    expect(viewport().style.getPropertyValue('scroll-snap-type')).toBe('');
    expect(viewport().scrollLeft).toBe(0);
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

  describe('dragging along a row that fits', () => {
    const row = () => host.querySelector('[role="tablist"]') as HTMLElement;

    // A pointer event on the row, at x and y on the screen, 16ms after
    // the last, as a pointer moves frame by frame; `wait` adds a pause.
    let clock = 0;
    const pointer = (type: string, x: number, y = 20, wait = 0) =>
      act(() => {
        clock += 16 + wait;
        const event = Object.assign(
          new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }),
          { pointerId: 1, isPrimary: true },
        );
        Object.defineProperty(event, 'timeStamp', { value: clock });
        row().dispatchEvent(event);
      });

    // Pressed at `from`, moved through each of `through`, held still,
    // then let go: a slow, deliberate drag.
    const drag = (from: number, through: ReadonlyArray<number>, y = 20) => {
      pointer('pointerdown', from);
      for (const x of through) pointer('pointermove', x, y);
      pointer('pointerup', through.at(-1) ?? from, y, 200);
    };

    // Where the mark is, in px from the row's start.
    const mark = () => Number.parseFloat(indicator().style.translate);

    const selected = () =>
      tabsOf().findIndex((tab) => tab.getAttribute('aria-selected') === 'true');

    const View = () => (
      <Tabs defaultValue="one">
        <TabsList aria-label="View">
          <TabsTab value="one">One</TabsTab>
          <TabsTab value="two">Two</TabsTab>
          <TabsTab value="three">Three</TabsTab>
          <TabsTab value="four" disabled>
            Four
          </TabsTab>
        </TabsList>
      </Tabs>
    );

    // Each tab 100px wide, side by side from x 0: their middles at 50,
    // 150, 250 and 350.
    const place = () =>
      tabsOf().forEach((tab, index) =>
        sized(tab, { offsetLeft: index * 100, offsetWidth: 100 }),
      );

    it('carries the mark with the pointer the whole way, between tabs too', () => {
      draw(<View />);
      place();
      pointer('pointerdown', 50);
      pointer('pointermove', 60);
      pointer('pointermove', 100);
      // Halfway from One to Two: the mark is too, and both are lit.
      expect(mark()).toBeCloseTo(50);
      // Nothing is selected until it is let go.
      expect(selected()).toBe(0);
      pointer('pointermove', 230);
      expect(mark()).toBeCloseTo(180);
    });

    it('settles on the nearest tab when let go, and selects it', () => {
      draw(<View />);
      place();
      drag(50, [60, 180]);
      expect(selected()).toBe(1);
      expect(mark()).toBeCloseTo(100);
      drag(150, [160, 120]);
      expect(selected()).toBe(1);
    });

    it('goes on to the tab a flick was heading for', () => {
      draw(<View />);
      place();
      pointer('pointerdown', 50);
      pointer('pointermove', 60);
      pointer('pointermove', 80);
      pointer('pointermove', 110);
      pointer('pointerup', 110);
      expect(selected()).toBe(1);
    });

    it('brings the mark to wherever the row is pressed, before it moves', () => {
      vi.useFakeTimers({ toFake: [...CLOCK] });
      draw(<View />);
      place();
      // The first frame, after which the mark no longer appears in place.
      act(() => vi.advanceTimersByTime(20));
      // Pressed between Two's middle and Three's.
      pointer('pointerdown', 200);
      expect(mark()).toBeCloseTo(150);
      // It comes on a transition, and follows frame by frame once it moves.
      expect(row().hasAttribute('data-tracking')).toBe(false);
      pointer('pointermove', 230);
      expect(mark()).toBeCloseTo(180);
      expect(row().hasAttribute('data-tracking')).toBe(true);
    });

    it('stops at the last tab it can select, short of a disabled one and the ends', () => {
      draw(<View />);
      place();
      pointer('pointerdown', 50);
      pointer('pointermove', 60);
      pointer('pointermove', 900);
      expect(mark()).toBeCloseTo(200);
      pointer('pointerup', 900, 20, 200);
      expect(selected()).toBe(2);
      drag(250, [230, -400]);
      expect(selected()).toBe(0);
    });

    it('scrubs from anywhere on the row, and a tap selects the tab under it', () => {
      draw(<View />);
      place();
      // One is selected: a drag from Three's middle still scrubs.
      drag(250, [230, 150]);
      expect(selected()).toBe(1);
      drag(250, []);
      expect(selected()).toBe(2);
      // A tap on the disabled tab goes back to the one selected.
      drag(350, []);
      expect(selected()).toBe(2);
      expect(mark()).toBeCloseTo(200);
    });

    it('draws the mark as it always is while it is scrubbed', () => {
      draw(<View />);
      place();
      pointer('pointerdown', 150);
      pointer('pointermove', 170);
      expect(indicator().className).not.toContain('scale');
      expect(indicator().className).not.toContain('shadow-lg');
      pointer('pointerup', 170, 20, 200);
      expect(selected()).toBe(1);
    });

    it('moves the mark sideways only, and never the page', () => {
      draw(<View />);
      place();
      drag(50, [55]);
      expect(selected()).toBe(0);
      // Pressed on Two, then up and down: the mark stays on Two.
      pointer('pointerdown', 150);
      pointer('pointermove', 158, 20);
      pointer('pointermove', 152, 80);
      pointer('pointermove', 150, -40);
      expect(mark()).toBeCloseTo(100);
      pointer('pointerup', 150, -40);
      expect(selected()).toBe(1);
      expect(row().style.touchAction).toBe('none');
      const move = new Event('touchmove', { cancelable: true });
      pointer('pointerdown', 150);
      act(() => row().dispatchEvent(move));
      expect(move.defaultPrevented).toBe(true);
      pointer('pointerup', 150);
    });

    it('scrolls a row too long to fit instead of dragging', () => {
      draw(<View />);
      place();
      sized(row(), { scrollWidth: 600, clientWidth: 300 });
      drag(50, [70, 250]);
      expect(selected()).toBe(0);
    });

    it('still fits while the mark reaches past the row’s end', () => {
      draw(<View />);
      place();
      // The tabs span 400px of a 400px row; the mark reaches 410.
      sized(row(), { scrollWidth: 410, clientWidth: 400 });
      pointer('pointerdown', 350 - 100);
      pointer('pointermove', 280);
      expect(row().hasAttribute('data-draggable')).toBe(true);
      pointer('pointerup', 280, 20, 200);
      expect(selected()).toBe(2);
    });

    it('still drags a row a pixel over, from rounding at its end', () => {
      draw(<View />);
      place();
      sized(row(), { scrollWidth: 400, clientWidth: 399 });
      drag(50, [70, 150]);
      expect(selected()).toBe(1);
    });

    it('keeps a Gesture Zone off the row', () => {
      draw(<View />);
      expect(row().getAttribute('data-zone-gesture')).toBe('disabled');
      expect(row().hasAttribute('data-draggable')).toBe(true);
    });

    it('slides the panels to the tab the mark is nearest, never between two', () => {
      vi.useFakeTimers({ toFake: [...CLOCK] });
      draw(<Swiping />);
      lay();
      tabsOf().forEach((tab, index) =>
        sized(tab, { offsetLeft: index * 100, offsetWidth: 100 }),
      );
      pointer('pointerdown', 50);
      pointer('pointermove', 60);
      pointer('pointermove', 90);
      // 0.4 of the way to Two: the mark is, but One's panel stays.
      expect(mark()).toBeCloseTo(40);
      expect(viewport().scrollLeft).toBe(0);
      pointer('pointermove', 120);
      // Past halfway: on the way to Two's panel.
      expect(mark()).toBeCloseTo(70);
      act(() => vi.advanceTimersByTime(100));
      expect(viewport().scrollLeft).toBeGreaterThan(0);
      expect(viewport().scrollLeft).toBeLessThan(300);
      act(() => vi.advanceTimersByTime(900));
      expect(viewport().scrollLeft).toBe(300);
      // The mark is still where the pointer has it.
      expect(mark()).toBeCloseTo(70);
      // Held still mid-drag, nothing is selected yet.
      expect(selected()).toBe(0);
      pointer('pointerup', 120, 20, 200);
      act(() => vi.advanceTimersByTime(1000));
      expect(viewport().scrollLeft).toBe(300);
      expect(selected()).toBe(1);
      expect(mark()).toBeCloseTo(100);
    });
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

describe('Tabs that fill', () => {
  const Filling = ({ fill, value }: { fill: boolean; value: string }) => (
    <Tabs fill={fill} value={value}>
      <TabsList aria-label="Settings">
        <TabsTab value="one">One</TabsTab>
        <TabsTab value="two">Two</TabsTab>
      </TabsList>
      <TabsPanels>
        <TabsPanel value="one">Long</TabsPanel>
        <TabsPanel value="two">Short</TabsPanel>
      </TabsPanels>
    </Tabs>
  );

  const scrolled = (panel: HTMLElement, top: number) =>
    act(() => {
      panel.scrollTop = top;
      panel.dispatchEvent(new Event('scroll'));
    });

  const under = () => viewport().hasAttribute('data-under');

  it('gives each panel its own scroll', () => {
    draw(<Filling fill value="one" />);
    for (const panel of panelsOf())
      expect(panel.className).toContain('overflow-y-auto');
    draw(<Filling fill={false} value="one" />);
    for (const panel of panelsOf())
      expect(panel.className).not.toContain('overflow-y-auto');
  });

  it('parts the panel in view from the tabs only while it has scrolled', () => {
    draw(<Filling fill value="one" />);
    const [one, two] = panelsOf();
    expect(under()).toBe(false);
    scrolled(one!, 200);
    expect(under()).toBe(true);
    draw(<Filling fill value="two" />);
    expect(under()).toBe(false);
    expect(one!.scrollTop).toBe(200);
    expect(two!.scrollTop).toBe(0);
    draw(<Filling fill value="one" />);
    expect(under()).toBe(true);
  });
});

it('keeps the panel in view touchable whatever makes it inert', async () => {
  draw(<Swiping />);
  sized(viewport(), { clientWidth: 400 });
  const [one, two] = panelsOf();
  await act(async () => {
    one!.setAttribute('inert', '');
    two!.removeAttribute('inert');
  });
  expect(one!.hasAttribute('inert')).toBe(false);
  expect(two!.hasAttribute('inert')).toBe(true);
});

it('holds its row of tabs at the top while what is around it scrolls', () => {
  const rowOf = (fill: boolean) => {
    draw(
      <Tabs defaultValue="one" fill={fill}>
        <TabsList>
          <TabsTab value="one">One</TabsTab>
        </TabsList>
      </Tabs>,
    );
    return host
      .querySelector('[data-tabs] > [data-slot="tabs-top"]')!
      .className.split(' ');
  };
  expect(rowOf(false)).toContain('sticky');
  expect(rowOf(true)).toEqual(['contents']);
});
