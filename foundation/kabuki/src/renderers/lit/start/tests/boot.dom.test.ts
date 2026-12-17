import { html, nothing } from 'lit-html';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { ViewOf } from '../../view/types.ts';
import { appOf } from '../../view/index.ts';
import { asInBrowser, flush } from '../../tests/page.ts';
import { App } from '../../tests/routed.ts';
import { views } from '../../tests/views.ts';
import { Runtime, Snapshot } from '../../../../core/index.ts';
import { List } from '../../../tests/fixture/actors.ts';
import { drawn, sendTo, startAfresh } from '../../../tests/fixture/seen.ts';
import { drawAround } from '../app.ts';
import { takeOver } from '../boot.ts';
import { toHtml } from '../pages.ts';
import { Start } from '../public.ts';
import { makeRenderer } from '../server.ts';

let root: HTMLElement;
let errors: ReturnType<typeof vi.spyOn>;
let unmount = () => {};
let made = 0;

beforeEach(() => {
  startAfresh();
  root = document.createElement('div');
  document.body.append(root);
  errors = vi.spyOn(console, 'error').mockImplementation(() => {});
});
afterEach(async () => {
  unmount();
  await flush();
  root.remove();
  vi.restoreAllMocks();
});

const ListApp = () =>
  appOf(views.list as ViewOf<typeof List>, { name: `list-${made++}` });

const served = (node: unknown) => {
  root.innerHTML = toHtml(node);
  asInBrowser();
  startAfresh();
};

const takenOver = async (node: unknown) => {
  ({ unmount } = takeOver(root, node));
  await flush();
};

describe('a page taken over', () => {
  it('keeps every node, draws each View once, then keeps keyed Children as they move', async () => {
    served(ListApp()());
    const [a, b, c] = root.querySelectorAll('li');
    await takenOver(ListApp()());
    expect(Object.values(drawn())).toEqual([1, 1, 1, 1, 1]);
    sendTo('List', { _tag: 'Arranged', ids: ['c', 'a', 'b'] });
    await flush();
    expect([...root.querySelectorAll('li')]).toEqual([c, a, b]);
    expect(errors).not.toHaveBeenCalled();
  });
});

describe('a page the app does not draw', () => {
  const isFresh = async () => {
    const App = ListApp();
    await takenOver(App());
    expect(root.textContent).toBe('List0a:0b:0c:0');
    expect(root.querySelectorAll('section')).toHaveLength(1);
    expect(String(errors.mock.calls[0]?.[0])).toContain('drawn afresh');
    startAfresh();
    App.runtime.runtime!.root.send({ _tag: 'Retitled', title: 'New' });
    await flush();
    expect(root.textContent).toBe('New0a:0b:0c:0');
    expect(drawn()).toEqual({ List: 1 });
    unmount();
    unmount = () => {};
    await flush();
    expect(App.runtime.runtime).toBe(null);
  };

  it('is drawn afresh, saying so, and follows nothing twice', async () => {
    served(html`<p>another app</p>`);
    await isFresh();
  });

  it('is drawn afresh when only a list deep in it is another length', async () => {
    const runtime = Runtime.make(List);
    runtime.root.send({ _tag: 'Arranged', ids: ['a'] });
    const saved = Snapshot.save(List, runtime.snapshot);
    served(ListApp()({ saved }));
    await isFresh();
  });

  it('is drawn afresh when a host took its comments out', async () => {
    root.innerHTML = '<section>List</section>';
    await isFresh();
  });
});

describe('what is around the app', () => {
  it('draws null on a server, then the running app', async () => {
    const parts = Start.app({
      routed: App,
      around: (app, withRuntime) =>
        html`${app}<i
            >${withRuntime((runtime) => runtime?.name ?? nothing)}</i
          >`,
    })['~start'];
    expect(toHtml(drawAround(parts, 'app'))).toContain('app');
    asInBrowser();
    let now: unknown = null;
    let hear = () => {};
    const running = {
      now: () => now as never,
      listen: (heard: () => void) => {
        hear = heard;
        return () => {};
      },
    };
    root.innerHTML = toHtml(drawAround(parts, 'app'));
    asInBrowser();
    ({ unmount } = takeOver(root, drawAround(parts, 'app', running)));
    expect(root.querySelector('i')!.textContent).toBe('');
    now = { name: 'acme' };
    hear();
    await flush();
    expect(root.querySelector('i')!.textContent).toBe('acme');
  });
});

describe('a Document', () => {
  it('is text, written around the page', async () => {
    const renderer = makeRenderer({
      app: Start.app({
        routed: App,
        document: (page) =>
          `<!doctype html><html lang="te"><head>${Start.head(page, 'viewport-fit=cover')}</head><body>${page.root}${Start.scripts(page)}</body></html>`,
      }),
      assets: {
        base: '/',
        entry: { script: '/entry.js', styles: [], preloads: [] },
        views: {},
      },
    });
    const shell = await renderer.shell();
    asInBrowser();
    expect(shell).toContain('<html lang="te">');
    expect(shell).toContain('content="viewport-fit=cover"');
    expect(shell).toContain('<script type="module" src="/entry.js"></script>');
  });
});
