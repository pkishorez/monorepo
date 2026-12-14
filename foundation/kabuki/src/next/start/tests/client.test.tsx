import { act } from 'react';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Start } from '../public.ts';
import { boot } from '../app/index.ts';
import type { Booted } from '../app/index.ts';
import { makeRenderer } from '../render/index.ts';
import { App } from './fixture/src/app.tsx';
import statics from './fixture/src/static.server.ts';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

let made = 0;
const appNamed = () =>
  Start.app({
    routed: App,
    name: `fixture-client-${made++}`,
    loading: <p className="splash">Loading…</p>,
  });

const assets = {
  base: '/',
  entry: { script: '/assets/entry.js', styles: [], preloads: [] },
  views: {},
};

const renderer = makeRenderer({ app: appNamed(), statics, assets });

const open = (html: string, at: string) => {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  document.head.innerHTML = parsed.head.innerHTML;
  document.body.innerHTML = parsed.body.innerHTML;
  history.replaceState(null, '', at);
};

const fetched: Array<string> = [];
let booted: Booted | undefined;
let errors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  fetched.length = 0;
  window.scrollTo = (() => {}) as typeof window.scrollTo;
  errors = vi.spyOn(console, 'error');
  globalThis.fetch = (async (input: RequestInfo | URL) => {
    const url = String(input);
    fetched.push(url);
    const value = await renderer.data(url);
    return value === null
      ? new Response('{}', { status: 404 })
      : Response.json(value);
  }) as typeof fetch;
});

afterEach(() => {
  act(() => booted?.unmount());
  booted = undefined;
  errors.mockRestore();
});

const start = async () => {
  await act(async () => {
    booted = await boot(appNamed());
  });
};

const root = () => document.getElementById('root')!;

const until = async (test: () => boolean) => {
  for (let tries = 0; tries < 50 && !test(); tries++)
    await act(() => new Promise((done) => setTimeout(done, 10)));
  expect(test()).toBe(true);
};

describe('booting in the browser', () => {
  it('hydrates the page the build drew, with its Static Data, fetching nothing', async () => {
    const page = await renderer.render('/blog/hello');
    expect(page._tag).toBe('Page');
    open(page._tag === 'Page' ? page.html : '', '/blog/hello');
    const drawn = root().querySelector('article');
    await start();
    expect(root().querySelector('article')).toBe(drawn);
    expect(root().textContent).toContain('The first post.');
    expect(fetched).toEqual([]);
    expect(errors).not.toHaveBeenCalled();
    await act(async () => root().querySelector('button')!.click());
    expect(root().textContent).toContain('clicked 1');
    expect(document.title).toBe('Hello');
  });

  it('draws over the Shell, loading the Static Data', async () => {
    open(await renderer.shell(), '/blog/hello');
    expect(root().textContent).toBe('Loading…');
    await start();
    await until(() => root().textContent!.includes('The first post.'));
    expect(fetched).toEqual(['/_data/blog.json', '/_data/blog/hello.json']);
    expect(root().querySelector('.splash')).toBeNull();
  });

  it("draws fresh when the host answers with another path's page", async () => {
    const page = await renderer.render('/blog/hello');
    open(page._tag === 'Page' ? page.html : '', '/blog/two%20words');
    await start();
    await until(() => root().textContent!.includes('A slug with a space.'));
    expect(root().textContent).not.toContain('The first post.');
    expect(errors).not.toHaveBeenCalled();
  });

  it('hydrates a page with a lazy View once its code has loaded', async () => {
    const page = await renderer.render('/lab');
    open(page._tag === 'Page' ? page.html : '', '/lab');
    expect(root().textContent).toContain('the lab');
    await start();
    expect(root().textContent).toContain('the lab');
    expect(errors).not.toHaveBeenCalled();
  });
});

describe('Start.useRuntime', () => {
  it('gives the running app to what is drawn around it, once it has hydrated', async () => {
    const seen: Array<string | null> = [];
    const Dock = ({ children }: { readonly children: ReactNode }) => {
      const runtime = Start.useRuntime();
      seen.push(runtime?.name ?? null);
      return (
        <>
          <output id="dock">{runtime?.name ?? 'none'}</output>
          {children}
        </>
      );
    };
    const docked = Start.app({
      routed: App,
      name: 'with-dock',
      around: (app) => <Dock>{app}</Dock>,
    });
    const page = await makeRenderer({ app: docked, statics, assets }).render(
      '/blog/hello',
    );
    open(page._tag === 'Page' ? page.html : '', '/blog/hello');
    expect(document.getElementById('dock')?.textContent).toBe('none');
    await act(async () => {
      booted = await boot(docked);
    });
    await until(
      () => document.getElementById('dock')?.textContent === 'with-dock',
    );
    expect(seen[0]).toBeNull();
    expect(errors).not.toHaveBeenCalled();
  });

  it('is null outside an app Start booted', () => {
    const Probe = () => <p>{String(Start.useRuntime())}</p>;
    expect(renderToString(<Probe />)).toBe('<p>null</p>');
  });
});

describe('render', () => {
  it('answers a redirect, a page with no Static Data and a path that is no Route', async () => {
    expect(await renderer.render('/posts/hello')).toEqual({
      _tag: 'Redirect',
      status: 308,
      location: '/blog/hello',
    });
    const missing = await renderer.render('/blog/nope');
    expect(missing).toMatchObject({ _tag: 'Page', status: 404 });
    expect(missing._tag === 'Page' && missing.html).toContain(
      'loading the post',
    );
    const lost = await renderer.render('/nowhere');
    expect(lost).toMatchObject({ _tag: 'Page', status: 404, route: null });
    expect(lost._tag === 'Page' && lost.html).toContain('nothing at');
    expect(lost._tag === 'Page' && lost.html).toContain(
      '<title>Not found</title>',
    );
  });
});
