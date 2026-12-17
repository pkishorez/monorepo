import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { Booted } from '../../../shared/start/types.ts';
import { statics } from '../fixture/routes.ts';
import { startAfresh } from '../fixture/seen.ts';
import type { RendererUnderTest } from '../renderer.ts';

const assets = {
  base: '/',
  entry: {
    script: '/assets/entry.js',
    styles: ['/assets/entry.css'],
    preloads: [],
  },
  views: {
    lab: {
      script: '/assets/lab.js',
      styles: ['/assets/lab.css'],
      preloads: [],
    },
  },
};

export const startSuite = <Node>({ flush, start }: RendererUnderTest<Node>) => {
  let made = 0;
  const app = () => start.app(`started-${made++}`);
  const renderer = start.makeRenderer({ app: app(), statics, assets });
  const pageAt = async (url: string) => {
    const page = await renderer.render(url);
    if (page._tag !== 'Page') throw new Error(`${url} is a redirect`);
    return page;
  };
  const parsed = (html: string) =>
    new DOMParser().parseFromString(html, 'text/html');

  const fetched: Array<string> = [];
  let booted: Booted<ReturnType<typeof start.app>> | undefined;
  let errors: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    startAfresh();
    fetched.length = 0;
    window.scrollTo = (() => {}) as typeof window.scrollTo;
    errors = vi.spyOn(console, 'error').mockImplementation(() => {});
    vi.stubGlobal('fetch', async (input: RequestInfo | URL) => {
      const url = String(input);
      fetched.push(url);
      const value = await renderer.data(url);
      return value === null
        ? new Response('{}', { status: 404 })
        : Response.json(value);
    });
  });

  afterEach(async () => {
    await flush(() => booted?.unmount());
    booted = undefined;
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.head.innerHTML = '';
    document.body.innerHTML = '';
  });

  const root = () => document.getElementById('root')!;
  const open = (html: string, at: string) => {
    const page = parsed(html);
    document.head.innerHTML = page.head.innerHTML;
    document.body.innerHTML = page.body.innerHTML;
    history.replaceState(null, '', at);
  };
  const boot = () =>
    flush(async () => {
      booted = await start.boot(app());
    });
  const reads = async (text: string) => {
    for (let tries = 0; tries < 100; tries++) {
      if (root().textContent!.includes(text)) return;
      await flush(() => new Promise((done) => setTimeout(done, 5)));
    }
    throw new Error(`#root never read ${text}: ${root().textContent}`);
  };
  const press = () => flush(() => root().querySelector('button')!.click());

  describe('a page drawn at the build', () => {
    it('is the whole Document, the app in #root, its head, Static Data and entry script', async () => {
      const page = await pageAt('/blog/hello');
      expect(page).toMatchObject({
        status: 200,
        path: '/blog/hello',
        route: 'Blog.Post',
      });
      expect(page.html).toMatch(/^<!doctype html>/i);
      const { head, body, title } = parsed(page.html);
      expect(title).toBe('Hello');
      expect(head.querySelector('meta[charset]')).not.toBeNull();
      expect(head.querySelector('meta[name="viewport"]')).not.toBeNull();
      expect(
        head
          .querySelector('meta[name="description"][data-kabuki]')
          ?.getAttribute('content'),
      ).toBe('Posts');
      expect(
        head.querySelector('link[rel="stylesheet"]')?.getAttribute('href'),
      ).toBe('/assets/entry.css');
      expect(body.querySelector('#root article')?.textContent).toBe('Hello');
      expect(
        JSON.parse(body.querySelector('#__kabuki_data__')!.textContent!),
      ).toEqual({
        path: '/blog/hello',
        data: {
          '/_data/blog.json': { posts: ['hello', 'other'] },
          '/_data/blog/hello.json': { title: 'Hello' },
        },
      });
      expect(
        body.querySelector('script[type="module"]')?.getAttribute('src'),
      ).toBe('/assets/entry.js');
    });

    it('waits for a lazy View, and links its code and styles', async () => {
      const { head, body } = parsed((await pageAt('/lab')).html);
      expect(body.querySelector('#root')?.textContent).toContain('the lab');
      const hrefs = [...head.querySelectorAll('link')].map((each) =>
        each.getAttribute('href'),
      );
      expect(hrefs).toContain('/assets/lab.css');
      expect(hrefs).toContain('/assets/lab.js');
    });

    it('is the App Shell with loading in #root, and no Static Data', async () => {
      const { body } = parsed(await renderer.shell());
      const shell = body.querySelector('#root')!;
      expect(shell.querySelector('.splash')?.textContent).toBe('Loading…');
      expect(shell.textContent).toBe('Loading…');
      expect(body.querySelector('#__kabuki_data__')).toBeNull();
    });

    it('answers a redirect, a page with no Static Data and a path that is no Route', async () => {
      expect(await renderer.render('/posts/hello')).toEqual({
        _tag: 'Redirect',
        status: 308,
        location: '/blog/hello',
      });
      const missing = await pageAt('/blog/nope');
      expect(missing.status).toBe(404);
      expect(missing.html).toContain('loading post');
      const lost = await pageAt('/nowhere');
      expect(lost).toMatchObject({ status: 404, route: null });
      expect(parsed(lost.html).title).toBe('Not found');
    });
  });

  describe('booting in the browser', () => {
    it('keeps the DOM the build drew, fetches nothing, then answers clicks', async () => {
      open((await pageAt('/blog/hello')).html, '/blog/hello');
      const drawn = root().querySelector('article');
      const button = root().querySelector('button');
      await boot();
      expect(root().querySelector('article')).toBe(drawn);
      expect(fetched).toEqual([]);
      expect(errors).not.toHaveBeenCalled();
      await press();
      expect(root().textContent).toContain('clicked 1');
      expect(root().querySelector('button')).toBe(button);
      expect(document.title).toBe('Hello');
    });

    it('keeps a page with a lazy View, once its code has loaded', async () => {
      open((await pageAt('/lab')).html, '/lab');
      const button = root().querySelector('button');
      await boot();
      expect(root().textContent).toContain('the lab');
      expect(root().querySelector('button')).toBe(button);
      expect(errors).not.toHaveBeenCalled();
      await press();
      expect(root().textContent).toContain('clicked 1');
    });

    it('draws over the Shell, loading the Static Data', async () => {
      open(await renderer.shell(), '/blog/hello');
      await boot();
      await reads('blog of 2 Hello');
      expect(fetched).toEqual(['/_data/blog.json', '/_data/blog/hello.json']);
      expect(root().querySelector('.splash')).toBeNull();
    });

    it("draws fresh when the host answers with another path's page", async () => {
      open((await pageAt('/blog/hello')).html, '/blog/other');
      await boot();
      await reads('blog of 2 Other');
      expect(root().textContent).not.toContain('Hello');
      expect(root().querySelectorAll('main')).toHaveLength(1);
      expect(errors).not.toHaveBeenCalled();
    });

    it('draws the app again with new code, as after a hot reload', async () => {
      open((await pageAt('/blog/hello')).html, '/blog/hello');
      const named = start.app('reloaded');
      await flush(async () => {
        booted = await start.boot(named);
      });
      await press();
      await flush(() => booted!.redraw(start.app('reloaded')));
      await reads('clicked 1');
      await press();
      expect(root().textContent).toContain('clicked 2');
    });
  });
};
