/* @jsxImportSource preact */
import type { ComponentChildren } from 'preact';
import { act } from 'preact/test-utils';
import { renderToString } from 'preact-render-to-string';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Start, boot } from '../public.ts';
import type { Booted } from '../../../../shared/start/app/index.ts';
import { makeRenderer } from '../server.ts';
import type { StartApp } from '../types.ts';
import { App } from '../../tests/routed.tsx';
import { statics } from '../../../tests/fixture/routes.ts';
import { seen } from '../../../tests/fixture/seen.ts';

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
  void act(() => booted?.unmount());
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
    const Dock = ({ children }: { readonly children: ComponentChildren }) => {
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

it('a View that throws stops the page a server draws, with its error', async () => {
  seen.breaks = new Error('snapped');
  const app = Start.app({ routed: App, name: 'broken' });
  const drawn = makeRenderer({ app, statics, assets }).render('/broken');
  await expect(drawn).rejects.toThrow('snapped');
  seen.breaks = undefined;
});
