import { Effect, Exit, Scope } from 'effect';
import { afterEach, expect, it, vi } from 'vitest';
import { Plugin as ServerPlugin } from '@kestack/connect-plugin/server';
import { Transports } from '@kestack/connect-plugin/ui';
import { TodosPlugin } from '../../../plugin.ts';
import todosServer from '../../../server.ts';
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

it('opens the kit’s About screen from its header, and clears this device’s copy after a confirm', async () => {
  Element.prototype.getAnimations = () => [];
  const own = Effect.runSync(Scope.make());
  const ada = await Effect.runPromise(
    Scope.provide(
      ServerPlugin.test(TodosPlugin, todosServer, { computer: 'ada' }),
      own,
    ),
  );
  await Effect.runPromise(ada.client.add_todo({ title: 'Buy milk' }));
  const root = document.createElement('div');
  document.body.append(root);
  const reload = vi.fn();
  const unmount = page.mount(root, {
    transport: Transports.fake({
      computers: [
        { id: 'ada', name: 'Ada-MacBook', online: true, version: '0.3.0' },
      ],
      protocol: () => ada.protocol,
    }),
    reload,
  });
  const text = () => document.body.textContent ?? '';
  const press = (name: string) => {
    const found = [...document.querySelectorAll('button')].find(
      (each) =>
        each.getAttribute('aria-label') === name ||
        each.textContent?.trim() === name,
    );
    if (found === undefined) throw new Error(`No button ${name}: ${text()}`);
    found.click();
  };
  const shows = (expected: string) =>
    vi.waitFor(() => expect(text()).toContain(expected), { timeout: 5_000 });
  await shows('Buy milk');
  press('About Todos');
  await shows('On this device');
  await shows('Ada-MacBookVersion 0.3.0');
  await shows('Storage on this device');
  press('Clear this app’s data on this device…');
  await shows('Clear Todos on this device?');
  press('Clear and reload');
  await vi.waitFor(() => expect(reload).toHaveBeenCalledOnce(), {
    timeout: 5_000,
  });
  unmount();
  await Effect.runPromise(Scope.close(own, Exit.void));
});
