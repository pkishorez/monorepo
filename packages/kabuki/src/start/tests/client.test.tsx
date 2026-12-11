// @vitest-environment jsdom
import { act } from 'react';
import { renderToString } from 'react-dom/server';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {} from '../../react/index.ts';
import { registry } from '../../react/registry.ts';
import { client } from '../client/index.ts';
import type { Build } from '../app/protocol/index.ts';
import { handler, prerender } from '../server/index.ts';
import { Start } from '../app/index.ts';
import started, { AppView } from './app/src/app.tsx';
import { router } from './app/src/routes.ts';
import Document from './app/src/document.tsx';
import server, { reset, runs } from './app/src/loaders.server.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

/*
 * A page the server drew, hydrated in a document: it matches, its Runtime
 * starts, the Query cache holds what the server drew each page with, and
 * the pages drawn without it load through the Loader RPC.
 */

const build: Build = {
  id: undefined,
  base: '/',
  entry: { script: '/entry.js', styles: [], preloads: [] },
  views: null,
  head: [],
};
const host = { env: { WORD: 'Read:' } };
const worker = handler({ app: started, server, build });

let root: Root | undefined;
let redraw: ((app: Parameters<typeof client>[0]) => void) | undefined;
let errors: Array<unknown> = [];
/** Every ask of the Loader RPC the browser made. */
let asked: Array<string> = [];

beforeEach(() => {
  reset();
  registry.clear();
  errors = [];
  vi.spyOn(console, 'error').mockImplementation((...args) => {
    // The server and the browser drawing in one process, as only a test does.
    if (String(args[0]).includes('multiple renderers')) return;
    errors.push(args);
  });
  asked = [];
  vi.stubGlobal('fetch', (input: string, init?: RequestInit) => {
    if (String(input).includes('/_kabuki/load')) asked.push(String(init?.body));
    return worker.fetch(new Request(new URL(input, location.href), init), host);
  });
});

afterEach(async () => {
  await act(async () => root?.unmount());
  root = undefined;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

/** Opens the page the server draws at `path`, as a browser would, and hydrates it. */
const open = async (path: string, init?: RequestInit) => {
  history.replaceState(null, '', path);
  const html = await (
    await worker.fetch(new Request(new URL(path, location.href), init), host)
  ).text();
  document.open();
  document.write(html);
  document.close();
  const drawn = document.body.innerHTML;
  await act(async () => {
    ({ root, redraw } = await client(started));
  });
  return drawn;
};

const until = async (check: () => boolean) => {
  for (let tries = 0; tries < 100; tries++) {
    if (check()) return;
    await act(() => new Promise((done) => setTimeout(done, 5)));
  }
  throw new Error(`never: ${document.body.innerHTML}`);
};

describe('hydrating a page Start drew', () => {
  it('matches the server HTML, with no error, and does not load again', async () => {
    const drawn = await open('/blog/hello');
    await until(() => document.querySelector('h1')?.textContent === 'Hello');
    expect(errors).toEqual([]);
    expect(document.body.innerHTML).toBe(drawn);
    expect(runs.sort()).toEqual(['Blog', 'Blog.Post:hello']);
    expect(asked).toEqual([]);
    expect(document.title).toBe('Hello');
  });

  it('keeps the data the server drew with: Back to the first page loads nothing again', async () => {
    await open('/blog/hello');
    await until(() => document.querySelector('h1')?.textContent === 'Hello');
    expect(runs.sort()).toEqual(['Blog', 'Blog.Post:hello']);

    // Away to another page, as a link the browser does not reload for…
    await act(async () => {
      history.pushState(null, '', '/');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await until(() => document.body.textContent!.includes('home'));
    // …and Back: the blog and its post are drawn from what the server drew.
    await act(async () => history.back());
    await until(() => document.querySelector('h1')?.textContent === 'Hello');
    expect(runs.sort()).toEqual(['Blog', 'Blog.Post:hello']);
    expect(asked).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('fetches nothing as it hydrates a dynamic page whose Stale time is 0: what the server drew it with is fresh for the reads that start then', async () => {
    expect(router.Account.loader).toBeDefined();
    const drawn = await open('/account', { headers: { cookie: 'user=ada' } });
    expect(drawn).toContain('signed in as <!-- -->ada');
    // Well past the Router's delay: the drawn answer is stale by now, and still not asked again.
    await act(() => new Promise((done) => setTimeout(done, 250)));
    expect(document.body.innerHTML).toBe(drawn);
    expect(asked).toEqual([]);
    expect(runs).toEqual(['Account']);
    expect(errors).toEqual([]);
  });

  it('loads a client place through the Loader RPC once the Runtime starts', async () => {
    await open('/dashboard');
    await until(() => document.body.textContent!.includes('visits'));
    expect(runs).toEqual(['Dashboard']);
    expect(asked).toHaveLength(1);
    expect(document.querySelector('#app')!.textContent).toBe(
      `${'/_kabuki/load'.length} visits`,
    );
    expect(errors).toEqual([]);
  });

  it('keeps what the server drew, and says so', async () => {
    const drawn = await open('/');
    await until(() => document.body.textContent!.includes('home'));
    expect(document.body.innerHTML).toBe(drawn);
    expect(document.querySelector('.stamp')!.textContent).toBe(
      'drawn by the server, dev',
    );
    expect(errors).toEqual([]);
  });

  it('keeps a client place with no data as the server drew it: it waited on nothing', async () => {
    const drawn = await open('/sketch');
    expect(drawn).toContain('the sketch');
    await until(() => document.querySelector('#sketch') !== null);
    expect(document.body.innerHTML).toBe(drawn);
    expect(errors).toEqual([]);
  });

  it('keeps a page the server drew failed, and loads nothing again', async () => {
    const drawn = await open('/blog/missing');
    await until(() => document.body.textContent!.includes('not found'));
    await act(() => new Promise((done) => setTimeout(done, 250)));
    expect(document.body.innerHTML).toBe(drawn);
    expect(runs.sort()).toEqual(['Blog', 'Blog.Post:missing']);
    expect(asked).toEqual([]);
    expect(errors).toEqual([]);
  });

  it('preloads the lazy Views the server drew before it hydrates', async () => {
    const drawn = await open('/lab');
    expect(
      document.querySelector('link[data-kabuki-view="src/lab.tsx"]'),
    ).not.toBeNull();
    expect(document.body.innerHTML).toBe(drawn);
    expect(document.body.textContent).toContain('the lab, loaded lazily');
    expect(errors).toEqual([]);
  });

  it('hands the Document the running app, and nothing outside Start', async () => {
    function Running() {
      const app = Start.useRuntime();
      return (
        <p id="runtime">
          {app?.runtime
            ? `${app.runtime.running} ${app.history.start.root.address === app.runtime.snapshot.root.address}`
            : 'none'}
        </p>
      );
    }
    expect(renderToString(<Running />)).toContain('none');
    await open('/blog/hello');
    await until(() => document.querySelector('h1')?.textContent === 'Hello');
    await act(async () =>
      redraw!(
        Start.app({
          router,
          view: AppView,
          document: ({ children }) => (
            <Document>
              <Running />
              {children}
            </Document>
          ),
        }),
      ),
    );
    await until(
      () => document.querySelector('#runtime')?.textContent === 'true true',
    );
    expect(errors).toEqual([]);
  });

  it('draws again with new code, as after a hot reload, and carries on', async () => {
    await open('/blog/hello');
    await until(() => document.querySelector('h1')?.textContent === 'Hello');
    await act(async () =>
      redraw!(
        Start.app({
          router,
          view: AppView,
          document: ({ children }) => (
            <Document>
              <p id="new">new code</p>
              {children}
            </Document>
          ),
        }),
      ),
    );
    await until(() => document.querySelector('#new') !== null);
    expect(document.querySelector('h1')!.textContent).toBe('Hello');
    expect(runs.sort()).toEqual(['Blog', 'Blog.Post:hello']);
    expect(errors).toEqual([]);
  });

  it('runs what the app attaches in the browser, and stops it when new code takes over', async () => {
    const seen: Array<string> = [];
    const attached = (code: string) =>
      Start.app({
        router,
        view: AppView,
        document: Document,
        attach: [
          (app) => {
            seen.push(`${code}: ${app.runtime!.running}`);
            return () => seen.push(`${code}: stopped`);
          },
        ],
      });
    history.replaceState(null, '', '/');
    const html = await (
      await worker.fetch(new Request(new URL('/', location.href)), host)
    ).text();
    document.open();
    document.write(html);
    document.close();
    await act(async () => {
      ({ root, redraw } = await client(attached('old')));
    });
    await until(() => document.body.textContent!.includes('home'));
    expect(seen).toEqual(['old: true']);
    await act(async () => redraw!(attached('new')));
    await until(() => seen.length === 3);
    expect(seen).toEqual(['old: true', 'old: stopped', 'new: true']);
    expect(errors).toEqual([]);
  });

  it('calls the app by the name it was given, else by its root Actor', async () => {
    const named: Array<string> = [];
    const app = (name?: string) =>
      Start.app({
        router,
        view: AppView,
        document: Document,
        ...(name ? { name } : {}),
        attach: [
          (runtime) => {
            named.push(runtime.name);
            return () => {};
          },
        ],
      });
    history.replaceState(null, '', '/');
    const html = await (
      await worker.fetch(new Request(new URL('/', location.href)), host)
    ).text();
    document.open();
    document.write(html);
    document.close();
    await act(async () => {
      ({ root, redraw } = await client(app('blog')));
    });
    await until(() => named.length === 1);
    await act(async () => root?.unmount());
    registry.clear();
    document.open();
    document.write(html);
    document.close();
    await act(async () => {
      ({ root, redraw } = await client(app()));
    });
    await until(() => named.length === 2);
    expect(named).toEqual(['blog', 'Router']);
    expect(errors).toEqual([]);
  });
});

describe('the App Shell', () => {
  /** Opens the App Shell at `path`, as a service worker answers a page with it, and hydrates it. */
  const openShell = async (path: string, app = started) => {
    history.replaceState(null, '', path);
    const html = await (
      await handler({ app, server, build }).fetch(
        new Request(new URL('/_kabuki/shell', location.href)),
        host,
      )
    ).text();
    document.open();
    document.write(html);
    document.close();
    const shown = document.getElementById('waiting')?.textContent;
    await act(async () => {
      ({ root, redraw } = await client(app));
    });
    return shown;
  };

  it('shows what the app says until it is drawn, then the app in its place', async () => {
    const shown = await openShell(
      '/blog/hello',
      Start.app({
        router,
        view: AppView,
        document: Document,
        loading: <p id="waiting">waiting</p>,
      }),
    );
    expect(shown).toBe('waiting');
    await until(() => document.querySelector('h1')?.textContent === 'Hello');
    expect(document.getElementById('waiting')).toBeNull();
    expect(errors).toEqual([]);
  });

  it('draws the app at its own URL, every place loading, with no error', async () => {
    await openShell('/blog/hello');
    await until(() => document.querySelector('h1')?.textContent === 'Hello');
    expect(runs.sort()).toEqual(['Blog', 'Blog.Post:hello']);
    expect(errors).toEqual([]);
  });

  it('draws a client page as the page itself would', async () => {
    await openShell('/dashboard');
    await until(() => document.body.textContent!.includes('visits'));
    expect(runs).toEqual(['Dashboard']);
    expect(errors).toEqual([]);
  });

  it('starts its static places from what the build kept, so a static page opens whole', async () => {
    const built: Build = {
      ...build,
      id: 'build-1',
      data: '/_kabuki/data/build-1',
    };
    const files = new Map<string, string>();
    await prerender({ app: started, server, build: built })(
      async (file, body) => {
        files.set(file, body);
      },
      host.env,
    );
    reset();
    const site = handler({ app: started, server, build: built });
    // The platform answers a file the build wrote; the server, the rest.
    vi.stubGlobal('fetch', async (input: string, init?: RequestInit) => {
      const url = new URL(input, location.href);
      const body = files.get(decodeURIComponent(url.pathname.slice(1)));
      return body !== undefined
        ? new Response(body)
        : site.fetch(new Request(url, init), host);
    });
    history.replaceState(null, '', '/blog/hello');
    const html = await (
      await site.fetch(
        new Request(new URL('/_kabuki/shell', location.href)),
        host,
      )
    ).text();
    document.open();
    document.write(html);
    document.close();
    await act(async () => {
      ({ root, redraw } = await client(started));
    });
    // Whole from its first frame: no place showed it was loading, and no Loader ran.
    expect(document.querySelector('h1')?.textContent).toBe('Hello');
    expect(document.body.textContent).toContain('2 posts');
    expect(document.body.textContent).not.toContain('loading…');
    expect(runs).toEqual([]);
    // Back to it later is from the Query cache, as a page the server drew is.
    await act(async () => {
      history.pushState(null, '', '/');
      window.dispatchEvent(new PopStateEvent('popstate'));
    });
    await until(() => document.body.textContent!.includes('home'));
    await act(async () => history.back());
    await until(() => document.querySelector('h1')?.textContent === 'Hello');
    expect(runs).toEqual([]);
    expect(errors).toEqual([]);
  });
});
