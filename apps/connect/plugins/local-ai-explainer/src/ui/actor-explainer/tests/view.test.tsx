import { mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { Effect, Exit, Scope } from 'effect';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import { Transports } from '@kestack/connect-plugin/ui';
import { ExplainerPlugin } from '../../../plugin.ts';
import explainerServer from '../../../server/index.ts';
import page from '../../index.tsx';

let home = '';
let scope = Effect.runSync(Scope.make());
beforeEach(() => {
  home = mkdtempSync(join(tmpdir(), 'explainer-view-'));
  vi.stubEnv('PLUGIN_DATA', home);
  scope = Effect.runSync(Scope.make());
});

Element.prototype.getAnimations = () => [];
Element.prototype.scrollIntoView = () => {};
vi.stubGlobal('matchMedia', (query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
}));

afterEach(async () => {
  await Effect.runPromise(Scope.close(scope, Exit.void));
  document.body.innerHTML = '';
  vi.unstubAllEnvs();
  rmSync(home, { recursive: true, force: true });
});

const url = '/c/ada/files/lessons/demo/0.mp4';

const button = (name: string) =>
  Array.from(document.querySelectorAll('button')).find(
    (node) =>
      node.textContent?.includes(name) ||
      node.getAttribute('aria-label') === name,
  );

const rowsOf = (label: string) =>
  document.querySelectorAll<HTMLButtonElement>(
    'ul[aria-label="' + label + '"] button',
  );

const press = (key: string) =>
  window.dispatchEvent(new KeyboardEvent('keydown', { key }));

it('reads calm, plays a lesson in the Watch, and keeps the key out of sight', async () => {
  writeFileSync(
    join(home, 'series.json'),
    JSON.stringify([
      {
        topic: 'Effect TS',
        agent: 'codex',
        model: '',
        voice: 'kokoro',
        createdAt: 1,
        id: 'demo',
        state: 'ready',
        progress: 'Ready to watch',
        sources: [],
        lessons: [
          { title: 'Lazy evaluation', url, transcript: 'A description.' },
        ],
      },
    ]),
  );
  const ada = await Effect.runPromise(
    Scope.provide(
      ServerPlugin.test(ExplainerPlugin, explainerServer, { computer: 'ada' }),
      scope,
    ),
  );
  const root = document.createElement('div');
  document.body.append(root);
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  const unmount = page.mount(root, {
    transport: Transports.fake({
      computers: [{ id: 'ada', name: 'Ada-MacBook', online: true }],
      protocol: () => ada.protocol,
    }),
  });
  await vi.waitFor(
    () => expect(root.textContent).toContain('Lazy evaluation'),
    { timeout: 5_000 },
  );
  expect(button('Play lesson 1')).toBeTruthy();
  expect(rowsOf('Series')).toHaveLength(1);
  expect(root.textContent).not.toContain('Kokoro');

  button('New series')?.click();
  await vi.waitFor(() => expect(button('Create')).toBeTruthy());
  button('Cancel')?.click();
  await vi.waitFor(() => expect(button('Create')).toBeUndefined());

  button('Settings')?.click();
  await vi.waitFor(() =>
    expect(rowsOf('Gemini narration')[0]?.textContent).toContain('Not set'),
  );
  rowsOf('Gemini narration')[0]?.click();
  await vi.waitFor(() =>
    expect(
      document.querySelector('input[type="password"]:enabled'),
    ).toBeTruthy(),
  );
  const field = document.querySelector<HTMLInputElement>(
    'input[type="password"]',
  )!;
  field.value = 'invalid';
  field.form?.requestSubmit();
  await vi.waitFor(() =>
    expect(rowsOf('Gemini narration')[0]?.textContent).toContain(
      'OpenRouter refused this key',
    ),
  );
  expect(document.querySelector('input[type="password"]')).toBeNull();
  press('Escape');
  await vi.waitFor(() => expect(rowsOf('Gemini narration')).toHaveLength(0));

  rowsOf('Series')[0]?.click();
  await vi.waitFor(() => expect(rowsOf('Lessons')).toHaveLength(1));
  rowsOf('Lessons')[0]?.click();
  await vi.waitFor(() =>
    expect(document.querySelector('video')?.getAttribute('src')).toBe(url),
  );
  const video = document.querySelector('video')!;
  expect(video.controls).toBe(true);
  video.dispatchEvent(new Event('ended'));
  await vi.waitFor(() => expect(button('Mark unwatched')).toBeTruthy());

  press('Escape');
  await vi.waitFor(() =>
    expect(
      document
        .querySelector('[data-slot="watch-mini"]')
        ?.hasAttribute('data-minimized'),
    ).toBe(true),
  );
  expect(document.querySelector('video')).toBe(video);
  expect(video.controls).toBe(false);
  button('Open Lazy evaluation')?.click();
  await vi.waitFor(() => expect(video.controls).toBe(true));

  expect(errors).not.toHaveBeenCalled();
  unmount();
  errors.mockRestore();
});

it('follows the timed transcript and opens how a series was made', async () => {
  writeFileSync(
    join(home, 'benchmark.json'),
    JSON.stringify({
      at: 1,
      lessons: [{ title: 'Meet Connect', transcript: 'Your computer' }],
      entries: [
        {
          id: 'stamp',
          course: 'art-of-explanation',
          lesson: 0,
          kind: 'timing',
          run: 'first',
          title: 'Aligned transcript',
          at: 2,
          detail: JSON.stringify([
            [0, 'Your', 0],
            [0.6, 'computer', 0],
          ]),
        },
      ],
    }),
  );
  const ada = await Effect.runPromise(
    Scope.provide(
      ServerPlugin.test(ExplainerPlugin, explainerServer, { computer: 'ada' }),
      scope,
    ),
  );
  const root = document.createElement('div');
  document.body.append(root);
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  const unmount = page.mount(root, {
    transport: Transports.fake({
      computers: [{ id: 'ada', name: 'Ada-MacBook', online: true }],
      protocol: () => ada.protocol,
    }),
  });
  await vi.waitFor(() => expect(button('Play lesson 1')).toBeTruthy(), {
    timeout: 5_000,
  });
  button('Play lesson 1')?.click();
  const word = () => document.querySelector<HTMLElement>('[data-word="1"]');
  await vi.waitFor(() => expect(word()).toBeTruthy());
  const video = document.querySelector('video')!;
  word()?.click();
  expect(video.currentTime).toBe(0.6);
  video.dispatchEvent(new Event('timeupdate'));
  await vi.waitFor(() =>
    expect(word()?.closest('button')?.getAttribute('aria-current')).toBe(
      'true',
    ),
  );
  expect(document.querySelector('track[kind="captions"]')).toBeTruthy();
  press('Escape');
  await vi.waitFor(() =>
    expect(
      document.querySelector('[data-slot="watch-mini"][data-minimized]'),
    ).toBeTruthy(),
  );
  button('Close')?.click();
  await vi.waitFor(() => expect(document.querySelector('video')).toBeNull());

  rowsOf('Series')[0]?.click();
  await vi.waitFor(() => expect(button('More')).toBeTruthy());
  button('More')?.click();
  const item = () =>
    Array.from(
      document.querySelectorAll<HTMLElement>('[role="menuitem"]'),
    ).find((each) => each.textContent === 'How it was made');
  await vi.waitFor(() => expect(item()).toBeTruthy());
  item()?.click();
  await vi.waitFor(() => expect(button('Export JSONL')?.disabled).toBe(false));
  expect(errors).not.toHaveBeenCalled();
  unmount();
  errors.mockRestore();
}, 15_000);

vi.mock('../../../server/production.ts', () => ({
  production: () => ({ setup: () => Effect.void }),
}));
