import { Effect, Exit, Scope } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import { Transports } from '@kestack/connect-plugin/ui';
import { BookmarksPlugin } from '../../../plugin.ts';
import { bookmarksServer } from '../../../server.ts';
import { fakeMeta } from '../../../tests/meta.ts';
import page from '../../index.tsx';

const scope = Effect.runSync(Scope.make());

vi.stubGlobal('matchMedia', (query: string) => ({
  matches: false,
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
}));

afterEach(async () => {
  await Effect.runPromise(Scope.close(scope, Exit.void));
  document.body.innerHTML = '';
});

it('draws a link on the only Computer that runs Bookmarks', async () => {
  const ada = await Effect.runPromise(
    Scope.provide(
      ServerPlugin.test(BookmarksPlugin, bookmarksServer(fakeMeta()), {
        computer: 'ada',
      }),
      scope,
    ),
  );
  await Effect.runPromise(
    ada.client.save_bookmark({ url: 'https://example.com/post' }),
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
    () => expect(root.textContent).toContain('A post worth reading'),
    {
      timeout: 5_000,
    },
  );
  expect(errors).not.toHaveBeenCalled();
  unmount();
  errors.mockRestore();
});
