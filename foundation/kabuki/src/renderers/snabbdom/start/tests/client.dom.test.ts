import type { Module } from 'snabbdom';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { View, h, html } from '../../view/public.ts';
import { Start, boot } from '../public.ts';
import type { Booted } from '../../../../shared/start/app/index.ts';
import { makeRenderer } from '../server.ts';
import type { StartApp } from '../types.ts';
import { App } from './fixture/src/app.ts';
import statics from './fixture/src/static.server.ts';

const assets = {
  base: '/',
  entry: { script: '/assets/entry.js', styles: [], preloads: [] },
  views: {},
};

const open = (page: string, at: string) => {
  const parsed = new DOMParser().parseFromString(page, 'text/html');
  document.head.innerHTML = parsed.head.innerHTML;
  document.body.innerHTML = parsed.body.innerHTML;
  history.replaceState(null, '', at);
};

let booted: Booted<StartApp> | undefined;

beforeEach(() => {
  window.scrollTo = (() => {}) as typeof window.scrollTo;
  vi.spyOn(console, 'error');
  vi.spyOn(console, 'warn');
});

afterEach(() => {
  booted?.unmount();
  booted = undefined;
  vi.restoreAllMocks();
});

const served = async (app: StartApp, at: string) => {
  const page = await makeRenderer({ app, statics, assets }).render(at);
  if (page._tag !== 'Page') throw new Error(page._tag);
  return page.html;
};

describe('a static page taken over', () => {
  it('keeps its nodes, hears its clicks and moves from there', async () => {
    const app = Start.app({ routed: App, name: 'taken-over' });
    open(await served(app, '/blog/hello'), '/blog/hello');
    const root = document.getElementById('root')!;
    const before = [...root.querySelectorAll('*')];
    booted = await boot(app);
    expect([...root.querySelectorAll('*')]).toEqual(before);
    const button = root.querySelector('button')!;
    button.click();
    await vi.waitFor(() => expect(button.textContent).toBe('clicked 1'));
    root.querySelector('a')!.click();
    await vi.waitFor(() => expect(root.textContent).toContain('Welcome'));
    expect(button.isConnected).toBe(true);
    expect(console.error).not.toHaveBeenCalled();
    expect(console.warn).not.toHaveBeenCalled();
  });
});

describe('Start.app', () => {
  it("runs the app's own modules", async () => {
    const own: Module = {
      create: (_, { elm }) => {
        if (elm instanceof HTMLButtonElement) elm.title = 'own';
      },
    };
    const app = Start.app({ routed: App, name: 'own', modules: [own] });
    open(await served(app, '/blog/hello'), '/blog/hello');
    booted = await boot(app);
    expect(document.querySelector('button')!.title).toBe('own');
  });
});

describe('Start.readRuntime', () => {
  it('gives the running app to what is drawn around it, once it has hydrated', async () => {
    const seen: Array<string | null> = [];
    const app = Start.app({
      routed: App,
      name: 'with-dock',
      around: (inside) =>
        View.part((self) => {
          const runtime = Start.readRuntime(self);
          seen.push(runtime?.name ?? null);
          return h('div', [h('output#dock', runtime?.name ?? 'none'), inside]);
        }),
    });
    open(await served(app, '/blog/hello'), '/blog/hello');
    const dock = document.getElementById('dock')!;
    expect(dock.textContent).toBe('none');
    seen.length = 0;
    booted = await boot(app);
    await vi.waitFor(() => expect(dock.textContent).toBe('with-dock'));
    expect(seen[0]).toBeNull();
    expect(seen.at(-1)).toBe('with-dock');
    expect(console.warn).not.toHaveBeenCalled();
  });

  it('is null outside an app Start booted', () => {
    expect(
      html(View.part((self) => h('p', String(Start.readRuntime(self))))),
    ).toBe('<p>null</p>');
  });
});
