import { act } from 'react';
import { createRoot } from 'react-dom/client';
import { renderToString } from 'react-dom/server';
import { Layer } from 'effect';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Actor, Runtime } from '../../core/index.ts';
import { View } from '../../react/index.ts';
import { Kabuki } from '../../react/public.ts';
import { Adapter, Route, Router } from '../public.ts';
import { memoryAdapter } from '../router/index.ts';
import type { Blocker } from '../router/index.ts';
import { App, fakeData, until } from './fixture.tsx';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let made = 0;
const unmounts: Array<() => void> = [];

const open = async (url: string, options: { readonly held?: boolean } = {}) => {
  const data = fakeData(options);
  const adapter = memoryAdapter(url);
  const Main = View.app(App, {
    name: `routed-${made++}`,
    layer: Layer.merge(data.layer, Layer.succeed(Adapter, adapter)),
    input: () => App.startAt(url),
  });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(<Main />));
  unmounts.push(() => {
    root.unmount();
    container.remove();
  });
  const text = () => container.textContent ?? '';
  const settle = (test: () => boolean) => act(() => until(test));
  const click = (label: string) =>
    act(() =>
      [...container.querySelectorAll('a')]
        .find((link) => link.textContent === label)!
        .dispatchEvent(
          new MouseEvent('click', {
            bubbles: true,
            cancelable: true,
            button: 0,
          }),
        ),
    );
  return { container, adapter, data, text, settle, click };
};

const scrolled: Array<[number, number]> = [];

beforeEach(() => {
  scrolled.length = 0;
  window.scrollTo = ((x: number, y: number) => {
    scrolled.push([x, y]);
  }) as typeof window.scrollTo;
  sessionStorage.clear();
});

afterEach(() => {
  for (const unmount of unmounts.splice(0)) act(unmount);
});

const STATE = '@kestack/kabuki/routing';
const kept = () =>
  (history.state as Record<string, { key: string; index: number }> | null)?.[
    STATE
  ];

const openBrowser = async () => {
  const data = fakeData();
  const Main = View.app(App, {
    name: `browser-${made++}`,
    layer: Layer.merge(data.layer, Router.browser()),
    input: () => App.startAt(),
  });
  const container = document.createElement('div');
  document.body.append(container);
  const root = createRoot(container);
  await act(async () => root.render(<Main />));
  unmounts.push(() => {
    root.unmount();
    container.remove();
  });
  const text = () => container.textContent ?? '';
  const settle = (test: () => boolean) => act(() => until(test));
  return { container, text, settle };
};

describe('a mounted app in the browser history', () => {
  it('keeps the key a load before wrote, so a reload puts its scroll back', async () => {
    history.replaceState({ [STATE]: { key: '0', index: 0 } }, '', '/');
    history.pushState({ [STATE]: { key: '3', index: 1 } }, '', '/settings');
    sessionStorage.setItem(
      'kabuki:scroll:0',
      JSON.stringify({ window: [0, 100] }),
    );
    sessionStorage.setItem(
      'kabuki:scroll:3',
      JSON.stringify({ window: [0, 700] }),
    );
    const app = await openBrowser();
    expect(app.text()).toContain('settings general');
    expect(kept()).toEqual({ key: '3', index: 1 });
    expect(scrolled.at(-1)).toEqual([0, 700]);
    await act(() => history.back());
    await app.settle(() => app.text().includes('home'));
    expect(app.text()).toContain('Home back');
    expect(kept()).toEqual({ key: '0', index: 0 });
    expect(scrolled.at(-1)).toEqual([0, 100]);
  });

  it('counts an in-page #anchor entry after the one shown, so a blocked Back is undone by one', async () => {
    history.replaceState(null, '', '/settings');
    const app = await openBrowser();
    expect(kept()).toEqual({ key: '0', index: 0 });
    await act(async () => {
      history.pushState(null, '', '/settings#top');
      dispatchEvent(new PopStateEvent('popstate', { state: null }));
    });
    await app.settle(() => kept()?.key === '1');
    expect(kept()).toEqual({ key: '1', index: 1 });
    let blocker: Blocker = { state: 'idle' };
    const Guard = () => {
      blocker = Router.useBlocker(true);
      return null;
    };
    const guard = createRoot(document.createElement('div'));
    await act(async () => guard.render(<Guard />));
    try {
      let popped = 0;
      const pop = () => void (popped += 1);
      addEventListener('popstate', pop);
      await act(async () => {
        history.back();
        await until(() => popped === 2);
      });
      removeEventListener('popstate', pop);
      expect(location.hash).toBe('#top');
      expect(blocker.state).toBe('blocked');
      expect(kept()).toEqual({ key: '1', index: 1 });
      expect(app.text()).toContain('settings general');
    } finally {
      act(() => guard.unmount());
    }
  });
});

describe('a mounted app', () => {
  it('draws each Route through the Outlet of the one above it', async () => {
    const app = await open('/projects/4/tasks/a');
    expect(app.text()).toContain('project 4 task a');
    expect(app.text()).toContain('Projects load');
  });

  it('draws the fallback at an index and the not-found View where nothing is', async () => {
    expect((await open('/projects/4')).text()).toContain('project index');
    const lost = await open('/nowhere');
    expect(lost.text()).toContain('lost /nowhere');
    expect(lost.text()).toContain('Not found: /nowhere');
    expect(document.title).toBe('Not found');
  });

  it('moves on a plain click of a Link, and marks the active one', async () => {
    const app = await open('/');
    const link = app.container.querySelector('a')!;
    expect(link.getAttribute('href')).toBe('/settings');
    await app.click('settings');
    await app.settle(() => app.text().includes('settings general'));
    expect(app.text()).toContain('Settings push');
    await app.settle(() => app.adapter.url() === '/settings');
    const here = [...app.container.querySelectorAll('a')].find(
      (each) => each.textContent === 'here',
    )!;
    expect(here.hasAttribute('data-active')).toBe(true);
  });

  it('shows pending while Static Data loads, navigating, then the page and its head', async () => {
    const app = await open('/', { held: true });
    await app.click('hello');
    await app.settle(() => app.text().includes('loading blog'));
    expect(
      app.container.querySelector('output')!.getAttribute('data-navigating'),
    ).toBe('true');
    app.data.release('/_data/blog.json');
    await app.settle(() => app.text().includes('loading post'));
    expect(app.text()).toContain('blog of 2');
    expect(
      app.container.querySelector('output')!.getAttribute('data-title'),
    ).toBe('hello');
    app.data.release('/_data/blog/hello.json');
    await app.settle(() => app.text().includes('Hello'));
    expect(
      app.container.querySelector('output')!.getAttribute('data-navigating'),
    ).toBe('false');
    expect(document.title).toBe('Hello');
    expect(
      app.container.querySelector('output')!.getAttribute('data-title'),
    ).toBe('Hello');
    expect(
      document.head
        .querySelector('meta[name="description"][data-kabuki]')!
        .getAttribute('content'),
    ).toBe('Posts');
  });

  it('draws the error View of a Route whose data failed, and retries it', async () => {
    const data = await open('/blog/hello', { held: true });
    data.data.failing.add('/_data/blog/hello.json');
    data.data.release('/_data/blog.json');
    data.data.release('/_data/blog/hello.json');
    await data.settle(() =>
      data.text().includes('failed: no /_data/blog/hello.json'),
    );
    data.data.failing.clear();
    await act(() =>
      data.container
        .querySelector('button')!
        .dispatchEvent(new MouseEvent('click', { bubbles: true })),
    );
    await data.settle(() => data.text().includes('Hello'));
  });

  it('scrolls a push to the top and puts a Back where the page was left', async () => {
    const app = await open('/');
    Object.defineProperty(window, 'scrollY', {
      value: 300,
      configurable: true,
    });
    await app.click('settings');
    await app.settle(() => app.text().includes('settings general'));
    expect(JSON.parse(sessionStorage.getItem('kabuki:scroll:0')!)).toEqual({
      window: [0, 300],
    });
    expect(scrolled.at(-1)).toEqual([0, 0]);
    Object.defineProperty(window, 'scrollY', { value: 50, configurable: true });
    await act(() => app.adapter.go(-1));
    await app.settle(() => app.text().includes('home'));
    expect(scrolled.at(-1)).toEqual([0, 300]);
    Object.defineProperty(window, 'scrollY', { value: 0, configurable: true });
  });

  it('says whether Back and Forward stay in the app', async () => {
    const app = await open('/');
    const status = () => app.container.querySelector('output')!;
    const can = () => [status().dataset['back'], status().dataset['forward']];
    expect(can()).toEqual(['false', 'false']);
    await app.click('settings');
    await app.settle(() => app.text().includes('settings general'));
    expect(can()).toEqual(['true', 'false']);
    await act(() => app.adapter.go(-1));
    await app.settle(() => app.text().includes('home'));
    expect(can()).toEqual(['false', 'true']);
  });

  it('holds a push and a Back while a blocker says so', async () => {
    const app = await open('/');
    let blocker: Blocker = { state: 'idle' };
    const Guard = () => {
      blocker = Router.useBlocker(true);
      return null;
    };
    const guard = createRoot(document.createElement('div'));
    await act(async () => guard.render(<Guard />));
    try {
      await app.click('settings');
      expect(blocker.state).toBe('blocked');
      expect(app.text()).toContain('home');
      await act(() => (blocker as { proceed(): void }).proceed());
      await app.settle(() => app.text().includes('settings general'));
      await app.settle(() => app.adapter.url() === '/settings');
      await act(() => app.adapter.go(-1));
      await app.settle(() => blocker.state === 'blocked');
      await app.settle(() => app.adapter.url() === '/settings');
      expect(app.text()).toContain('settings general');
      await act(() => (blocker as { reset(): void }).reset());
      expect(blocker.state).toBe('idle');
      expect(app.text()).toContain('settings general');
    } finally {
      act(() => guard.unmount());
    }
  });

  it('draws a past Snapshot with its data, and touches no URL', async () => {
    const live = Runtime.make(App.actor, {
      input: App.startAt('/blog/hello', {
        '/_data/blog.json': { posts: ['hello'] },
        '/_data/blog/hello.json': { title: 'Then' },
      }),
      mode: 'snapshot',
    });
    const html = renderToString(<Kabuki of={live.snapshot} view={App} />);
    expect(html).toContain('blog of <!-- -->1');
    expect(html).toContain('<article>Then</article>');
  });

  it('warns once when a View with a child Route never draws its Outlet', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const routes = Router.define({
      Top: Route.at('/top', {
        children: { Leaf: Route.at('/leaf', { params: {} }) },
      }),
    });
    const TopLive = Actor.define('Top', {}).build({});
    const Bare = Router.mount(routes, {
      routes: {
        Top: {
          view: View.make(TopLive, () => <p>top</p>),
          routes: { Leaf: {} },
        },
      },
    });
    const Main = View.app(Bare, {
      name: `bare-${made++}`,
      input: () => Bare.startAt('/top/leaf'),
    });
    const root = createRoot(document.createElement('div'));
    await act(async () => root.render(<Main />));
    act(() => root.unmount());
    expect(warn).toHaveBeenCalledWith(
      expect.stringContaining("Top's View has a child Route to draw"),
    );
    warn.mockRestore();
  });
});
