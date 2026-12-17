import { act } from 'react';
import type { ReactNode } from 'react';
import { renderToString } from 'react-dom/server';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Start, boot } from '../public.ts';
import type { Booted } from '../../../../shared/start/app/index.ts';
import { makeRenderer } from '../server.ts';
import type { StartApp } from '../types.ts';
import { App } from './fixture/src/app.tsx';
import statics from './fixture/src/static.server.ts';

(
  globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }
).IS_REACT_ACT_ENVIRONMENT = true;

const assets = {
  base: '/',
  entry: { script: '/assets/entry.js', styles: [], preloads: [] },
  views: {},
};

const open = (html: string, at: string) => {
  const parsed = new DOMParser().parseFromString(html, 'text/html');
  document.head.innerHTML = parsed.head.innerHTML;
  document.body.innerHTML = parsed.body.innerHTML;
  history.replaceState(null, '', at);
};

let booted: Booted<StartApp> | undefined;
let errors: ReturnType<typeof vi.spyOn>;

beforeEach(() => {
  window.scrollTo = (() => {}) as typeof window.scrollTo;
  errors = vi.spyOn(console, 'error');
});

afterEach(() => {
  act(() => booted?.unmount());
  booted = undefined;
  errors.mockRestore();
});

const until = async (test: () => boolean) => {
  for (let tries = 0; tries < 50 && !test(); tries++)
    await act(() => new Promise((done) => setTimeout(done, 10)));
  expect(test()).toBe(true);
};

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
