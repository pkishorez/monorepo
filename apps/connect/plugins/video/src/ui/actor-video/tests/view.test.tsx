import { Effect, Exit, Scope } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import { Transports } from '@kestack/connect-plugin/ui';
import page from '../../index.tsx';
import { serverOn } from './world.ts';

vi.stubGlobal('matchMedia', (query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
}));

Object.defineProperty(Element.prototype, 'getAnimations', {
  configurable: true,
  value: () => [],
});

const scope = Effect.runSync(Scope.make());

afterEach(async () => {
  await Effect.runPromise(Scope.close(scope, Exit.void));
  document.body.innerHTML = '';
});

const LINK = 'https://www.youtube.com/watch?v=dQw4w9WgXcQ';

it('offers the link it is opened with, saves it, and drops it from the address', async () => {
  history.replaceState(null, '', `/?add=${encodeURIComponent(LINK)}&tab=1`);
  const ada = await Effect.runPromise(Scope.provide(serverOn('ada'), scope));
  const root = document.createElement('div');
  document.body.append(root);
  const unmount = page.mount(root, {
    transport: Transports.fake({
      computers: [{ id: 'ada', name: 'Ada-MacBook', online: true }],
      protocol: () => ada.protocol,
    }),
  });
  await vi.waitFor(
    () => {
      expect(document.body.textContent).toContain('A talk worth watching');
      expect(document.body.textContent).toContain('Save this video?');
    },
    { timeout: 5_000 },
  );
  const field = document.querySelector<HTMLInputElement>(
    'input[aria-label="Video link"]',
  );
  expect(field?.value).toBe(LINK);
  expect(document.body.textContent).toContain('It downloads on Ada-MacBook');
  const save = [...document.querySelectorAll('button')].find(
    (button) => button.textContent === 'Save',
  );
  save?.click();
  await vi.waitFor(
    () => {
      expect(location.search).toBe('?tab=1');
      expect(document.body.textContent).not.toContain('Save this video?');
    },
    { timeout: 5_000 },
  );
  const { videos } = await Effect.runPromise(ada.client.list_videos());
  expect(videos.map(({ url }) => url)).toContain(LINK);
  unmount();
}, 20_000);
