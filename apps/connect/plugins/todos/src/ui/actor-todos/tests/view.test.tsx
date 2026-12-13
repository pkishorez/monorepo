import { Effect, Exit, Scope } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import { Transports } from '@kestack/connect-plugin/ui';
import { TodosPlugin } from '../../../plugin.ts';
import todosServer from '../../../server/index.ts';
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

it('draws a to-do on the only Computer that runs Todos', async () => {
  const ada = await Effect.runPromise(
    Scope.provide(
      ServerPlugin.test(TodosPlugin, todosServer, { computer: 'ada' }),
      scope,
    ),
  );
  await Effect.runPromise(ada.client.add_todo({ title: 'Buy milk' }));
  const root = document.createElement('div');
  document.body.append(root);
  const errors = vi.spyOn(console, 'error').mockImplementation(() => {});
  const unmount = page.mount(root, {
    transport: Transports.fake({
      computers: [{ id: 'ada', name: 'Ada-MacBook', online: true }],
      protocol: () => ada.protocol,
    }),
  });
  await vi.waitFor(() => expect(root.textContent).toContain('Buy milk'), {
    timeout: 5_000,
  });
  expect(errors).not.toHaveBeenCalled();
  unmount();
  errors.mockRestore();
});
