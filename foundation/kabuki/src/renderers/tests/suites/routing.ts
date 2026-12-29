import { Layer } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Runtime } from '../../../core/index.ts';
import { Adapter, Router } from '../../../shared/routing/public.ts';
import { memoryAdapter } from '../../../shared/routing/router/index.ts';
import type { Blocker } from '../../../shared/routing/types.ts';
import { fakeData } from '../fixture/routes.ts';
import { seen } from '../fixture/seen.ts';
import type { AnyRenderer } from '../renderer.ts';
import { stageOf, textOf } from '../stage.ts';

const STATE = '@kestack/kabuki/routing';
const kept = () =>
  (history.state as Record<string, { key: string; index: number }> | null)?.[
    STATE
  ];
const scrollTo = (y: number) =>
  Object.defineProperty(window, 'scrollY', { value: y, configurable: true });

const heldBlocker = () => {
  const { blocker } = seen;
  expect(blocker.state).toBe('blocked');
  return blocker as Extract<Blocker, { state: 'blocked' }>;
};

const routingStage = <Node>(renderer: AnyRenderer<Node>) => {
  const { routed, flush } = renderer;
  const stage = stageOf(renderer);
  const scrolled: Array<[number, number]> = [];
  let made = 0;

  beforeEach(() => {
    scrolled.length = 0;
    window.scrollTo = ((x: number, y: number) => {
      scrolled.push([x, y]);
    }) as typeof window.scrollTo;
    sessionStorage.clear();
    document.title = '';
  });

  afterEach(() => void scrollTo(0));

  const open = async (url: string, options: { held?: boolean } = {}) => {
    const data = fakeData(options);
    const adapter = memoryAdapter(url);
    const App = renderer.app(routed.app, {
      name: `routed-${made++}`,
      layer: Layer.merge(data.layer, Layer.succeed(Adapter, adapter)),
      input: () => routed.app.startAt(url),
    });
    await stage.show(App());
    return { data, adapter };
  };

  const openBrowser = () =>
    stage.show(
      renderer.app(routed.app, {
        name: `routed-${made++}`,
        layer: Layer.merge(fakeData().layer, Router.browser()),
        input: () => routed.app.startAt(),
      })(),
    );

  const link = (label: string) =>
    stage.all('a').find((each) => each.textContent === label)!;
  const click = async (target: Element, init: MouseEventInit = {}) => {
    const event = new MouseEvent('click', {
      bubbles: true,
      cancelable: true,
      button: 0,
      ...init,
    });
    let taken = false;
    const last = (heard: Event) => {
      taken = heard.defaultPrevented;
      heard.preventDefault();
    };
    window.addEventListener('click', last, { once: true });
    await flush(() => target.dispatchEvent(event));
    return taken;
  };
  const reads = (text: string) =>
    stage.until(() => stage.text().includes(text));
  const status = () => stage.find('output').dataset;
  return { stage, scrolled, open, openBrowser, link, click, reads, status };
};

export const routingSuite = <Node>(renderer: AnyRenderer<Node>) => {
  const { routed, flush, kabuki } = renderer;
  const { stage, scrolled, open, link, click, reads, status } =
    routingStage(renderer);

  describe('a mounted Router', () => {
    it('draws each Route through the Outlet of the one above it, or its fallback', async () => {
      await open('/projects/4/tasks/a');
      expect(stage.text()).toContain('project 4 task a');
      expect(stage.text()).toContain('Projects load');
      await stage.close();
      await open('/projects/4');
      expect(stage.text()).toContain('project 4 project index');
    });

    it('draws the not-found View where nothing is', async () => {
      await open('/nowhere');
      expect(stage.text()).toContain('lost /nowhere');
      expect(stage.text()).toContain('Not found: /nowhere');
      expect(document.title).toBe('Not found');
    });

    it('keeps what is above the Route that moves: its DOM and its Model', async () => {
      await open('/');
      const shell = stage.find('main');
      await click(stage.find('button'));
      expect(stage.text()).toContain('clicked 1');
      await click(link('settings'));
      await reads('settings general');
      expect(stage.find('main')).toBe(shell);
      expect(stage.text()).toContain('clicked 1');
    });

    it('draws pending while Static Data loads, navigating, then the page and its head', async () => {
      const { data } = await open('/', { held: true });
      await click(link('hello'));
      await reads('loading blog');
      expect(status()['navigating']).toBe('true');
      await flush(() => data.release('/_data/blog.json'));
      await reads('loading post');
      expect(stage.text()).toContain('blog of 2');
      expect(status()['title']).toBe('hello');
      await flush(() => data.release('/_data/blog/hello.json'));
      await reads('Hello');
      expect(status()['navigating']).toBe('false');
      expect(status()['title']).toBe('Hello');
      expect(document.title).toBe('Hello');
      expect(
        document.head
          .querySelector('meta[name="description"][data-kabuki]')!
          .getAttribute('content'),
      ).toBe('Posts');
    });

    it('draws the error View of a Route whose Static Data failed, and retries it', async () => {
      const { data } = await open('/blog/hello', { held: true });
      data.failing.add('/_data/blog/hello.json');
      data.release('/_data/blog.json');
      data.release('/_data/blog/hello.json');
      await reads('failed: no /_data/blog/hello.json');
      expect(stage.text()).toContain('blog of 2');
      data.failing.clear();
      await click(
        stage.all('button').find((each) => /failed/.test(each.textContent!))!,
      );
      await reads('Hello');
    });

    it('draws the error View of a Route whose View throws, and draws it again on retry', async () => {
      vi.spyOn(console, 'error').mockImplementation(() => {});
      seen.breaks = new Error('snapped');
      await open('/broken');
      expect(stage.text()).toContain('failed: snapped');
      expect(stage.text()).toContain('clicked 0');
      seen.breaks = undefined;
      await click(
        stage.all('button').find((each) => /failed/.test(each.textContent!))!,
      );
      await reads('mended');
    });

    if ('lazyTicker' in renderer)
      it('draws a lazy Route once its code has loaded', async () => {
        await open('/');
        await click(link('lab'));
        await reads('the lab');
      });

    it('warns once when a View with a child Route never draws its Outlet', async () => {
      const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
      const url = '/top/leaf';
      const App = renderer.app(routed.bare, {
        name: 'bare',
        layer: Layer.merge(
          fakeData().layer,
          Layer.succeed(Adapter, memoryAdapter(url)),
        ),
        input: () => routed.bare.startAt(url),
      });
      await stage.show(App());
      expect(warn.mock.calls.map(([first]) => String(first))).toEqual([
        expect.stringContaining("Top's View has a child Route to draw"),
      ]);
    });

    it('draws a past Snapshot with its data, and leaves the page around it alone', async () => {
      const past = Runtime.make(routed.app.actor, {
        input: routed.app.startAt('/blog/hello', {
          '/_data/blog.json': { posts: ['hello'] },
          '/_data/blog/hello.json': { title: 'Then' },
        }),
        mode: 'snapshot',
      });
      const node = kabuki(past.snapshot, routed.app);
      if ('html' in renderer)
        expect(textOf(renderer.html(node))).toContain('blog of 1 Then');
      await stage.show(node);
      expect(stage.find('article').textContent).toBe('Then');
      expect(document.title).toBe('');
      expect(scrolled).toEqual([]);
    });
  });

  describe('a Link', () => {
    it('moves the app on a plain click, and is marked while its Route is the current one', async () => {
      const { adapter } = await open('/');
      expect(link('settings').getAttribute('href')).toBe('/settings');
      expect(link('settings').hasAttribute('data-active')).toBe(false);
      expect(await click(link('settings'))).toBe(true);
      await reads('settings general');
      expect(stage.text()).toContain('Settings push');
      await stage.until(() => adapter.url() === '/settings');
      expect(link('here').hasAttribute('data-active')).toBe(true);
    });

    it('leaves a click for a new tab to the browser', async () => {
      const { adapter } = await open('/');
      for (const held of [
        { metaKey: true },
        { ctrlKey: true },
        { shiftKey: true },
        { button: 1 },
      ])
        expect(await click(link('settings'), held)).toBe(false);
      expect(adapter.url()).toBe('/');
      expect(stage.text()).toContain('home');
    });

    it('loads its Route once pointed at for a moment, or focused', async () => {
      const { data } = await open('/');
      const point = (target: Element, over: string, enter: string) =>
        flush(() => {
          target.dispatchEvent(new MouseEvent(over, { bubbles: true }));
          target.dispatchEvent(new MouseEvent(enter));
        });
      await point(link('hello'), 'mouseover', 'mouseenter');
      await point(link('hello'), 'mouseout', 'mouseleave');
      await flush(() => new Promise((done) => setTimeout(done, 80)));
      expect(data.preloaded).toEqual([]);
      await point(link('hello'), 'mouseover', 'mouseenter');
      await stage.until(() => data.preloaded.length > 0);
      expect(data.preloaded).toEqual([
        '/_data/blog.json',
        '/_data/blog/hello.json',
      ]);
      data.preloaded.length = 0;
      await flush(() => (link('hello') as HTMLElement).focus());
      expect(data.preloaded).toContain('/_data/blog/hello.json');
    });
  });

  describe('moves', () => {
    it('scrolls a push to the top, and puts a Back where the page was left', async () => {
      const { adapter } = await open('/');
      scrollTo(300);
      await click(link('settings'));
      await reads('settings general');
      expect(JSON.parse(sessionStorage.getItem('kabuki:scroll:0')!)).toEqual({
        window: [0, 300],
      });
      expect(scrolled.at(-1)).toEqual([0, 0]);
      scrollTo(50);
      await flush(() => adapter.go(-1));
      await reads('home');
      expect(scrolled.at(-1)).toEqual([0, 300]);
    });
  });

  describe('a blocker', () => {
    it('holds a push and a Back while it says so', async () => {
      seen.blocks = true;
      const { adapter } = await open('/');
      await click(link('settings'));
      expect(stage.text()).toContain('home');
      await flush(() => heldBlocker().proceed());
      await reads('settings general');
      await stage.until(() => adapter.url() === '/settings');
      await flush(() => adapter.go(-1));
      await stage.until(() => seen.blocker.state === 'blocked');
      await stage.until(() => adapter.url() === '/settings');
      expect(stage.text()).toContain('settings general');
      await flush(() => heldBlocker().reset());
      expect(seen.blocker.state).toBe('idle');
      expect(stage.text()).toContain('settings general');
      seen.blocks = false;
      await flush(() => adapter.go(-1));
      await reads('home');
    });
  });
};

export const sharedRoutingSuite = <Node>(renderer: AnyRenderer<Node>) => {
  const { flush } = renderer;
  const { stage, scrolled, open, openBrowser, link, click, reads, status } =
    routingStage(renderer);

  it('says whether Back and Forward stay in the app', async () => {
    const { adapter } = await open('/');
    const can = () => [status()['back'], status()['forward']];
    expect(can()).toEqual(['false', 'false']);
    await click(link('settings'));
    await reads('settings general');
    expect(can()).toEqual(['true', 'false']);
    await flush(() => adapter.go(-1));
    await reads('home');
    expect(can()).toEqual(['false', 'true']);
  });

  it('keeps the key a load before wrote, so a reload puts its scroll back', async () => {
    history.replaceState({ [STATE]: { key: '0', index: 0 } }, '', '/');
    history.pushState({ [STATE]: { key: '3', index: 1 } }, '', '/settings');
    for (const [key, y] of [
      ['0', 100],
      ['3', 700],
    ] as const)
      sessionStorage.setItem(
        `kabuki:scroll:${key}`,
        JSON.stringify({ window: [0, y] }),
      );
    await openBrowser();
    expect(stage.text()).toContain('settings general');
    expect(kept()).toEqual({ key: '3', index: 1 });
    expect(scrolled.at(-1)).toEqual([0, 700]);
    await flush(() => history.back());
    await reads('home');
    expect(stage.text()).toContain('Home back');
    expect(kept()).toEqual({ key: '0', index: 0 });
    expect(scrolled.at(-1)).toEqual([0, 100]);
  });

  it('counts an in-page #anchor entry after the one drawn, so a blocked Back is undone by one', async () => {
    history.replaceState(null, '', '/settings');
    await openBrowser();
    expect(kept()).toEqual({ key: '0', index: 0 });
    await flush(() => {
      history.pushState(null, '', '/settings#top');
      dispatchEvent(new PopStateEvent('popstate', { state: null }));
    });
    await stage.until(() => kept()?.key === '1');
    expect(kept()).toEqual({ key: '1', index: 1 });
    seen.blocks = true;
    let popped = 0;
    const pop = () => void (popped += 1);
    addEventListener('popstate', pop);
    await flush(() => history.back());
    await stage.until(() => popped === 2);
    removeEventListener('popstate', pop);
    expect(location.hash).toBe('#top');
    heldBlocker();
    expect(kept()).toEqual({ key: '1', index: 1 });
    expect(stage.text()).toContain('settings general');
  });
};
