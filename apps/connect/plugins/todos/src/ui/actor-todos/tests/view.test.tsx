import { Effect, Exit, Layer, Scope, Stream } from 'effect';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { View } from '@kestack/kabuki/react';
import { Page, Router } from '@kestack/kabuki/routing';
import type { AnyPluginServer } from '@kestack/connect/plugin';
import {
  type PluginInstances,
  PluginLinks,
  type UiComputer,
} from '@kestack/connect/plugin/ui';
import { inTab } from '@kestack/connect/plugin/tab';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { Replicas } from '@kestack/std-toolkit/replica';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import todosServer from '../../../server.ts';
import todos from '../../index.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });
window.matchMedia = (query: string) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
    addListener: () => {},
    removeListener: () => {},
  }) as unknown as MediaQueryList;

const ada: UiComputer = {
  id: 'ada',
  name: 'Ada-MacBook',
  reachable: true,
  instances: [
    { name: 'work', status: { _tag: 'Ready' }, reachable: true },
    {
      name: 'home',
      status: { _tag: 'Failed', why: 'No disk' },
      reachable: true,
    },
  ],
};

const listed = (computers: ReadonlyArray<UiComputer>): PluginInstances => ({
  online: true,
  live: true,
  savedAt: 1_000,
  origins: Object.fromEntries(computers.map(({ id }) => [id, null])),
  computers,
});

const Home = Page.define({ path: '/' });
const App = Page.define({ pages: { Home, todos: todos.page } });
const AppLive = App.build({
  pages: { Home: Home.build(), todos: todos.live },
});
const AppView = View.make(AppLive, (self) =>
  self.children.todos ? (
    <>
      <aside>
        <todos.Nested instance={self.children.todos} />
      </aside>
      <main>
        <todos.View instance={self.children.todos} />
      </main>
    </>
  ) : null,
);
const Routes = Router.define(App);
const RouterView = Router.view(Routes, AppView);

const tick = () => act(() => new Promise((done) => setTimeout(done, 0)));
const settle = async () => {
  for (let i = 0; i < 10; i++) await tick();
};

let host: HTMLDivElement;
let root: Root;
let scope: Scope.Closeable;
let count = 0;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  scope = Effect.runSync(Scope.make());
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  await Effect.runPromise(Scope.close(scope, Exit.void));
});

const draw = async (instances: Stream.Stream<PluginInstances>) => {
  const protocol = await Effect.runPromise(
    inTab(todosServer as unknown as AnyPluginServer, {
      database: 'todos-view-test',
      table: (source) => Memory.make(source).layer,
    }).pipe(Effect.orDie, Scope.provide(scope)),
  );
  const links = Layer.succeed(
    PluginLinks,
    PluginLinks.of({
      instances: () => instances,
      protocol: () => protocol,
      status: () => Effect.void,
    }),
  );
  const layer = Replicas.layer(todos.replicas).pipe(
    Layer.provideMerge(Layer.merge(links, MemoryStore.make())),
  );
  const Drawn = View.app(RouterView, {
    name: `todos-view-${count++}`,
    layer,
    input: () => RouterView.startAt('/plugins/todos'),
  });
  await act(async () => root.render(<Drawn />));
  await settle();
};

const heard = (computers: ReadonlyArray<UiComputer>) =>
  Stream.concat(Stream.make(listed(computers)), Stream.never);

const nested = () => host.querySelector('aside')!;
const page = () => host.querySelector('main')!;
const link = (name: string) =>
  [...nested().querySelectorAll('a')].find(
    (each) => each.textContent?.includes(name) === true,
  )!;

describe('the Todos page area and nested panel', () => {
  it('lists each Instance under its Computer, beside a page that asks for one', async () => {
    await draw(heard([ada]));
    expect(nested().querySelector('h2')?.textContent).toBe('Todos');
    expect(nested().textContent).toContain('Ada-MacBook');
    expect(link('work').getAttribute('href')).toBe('/plugins/todos/ada/work');
    expect(link('home').textContent).toContain('Failed');
    expect(link('work').getAttribute('aria-current')).toBeNull();
    expect(page().querySelector('h1')?.textContent).toBe('Todos');
    expect(page().textContent).toContain('Pick an Instance');
  });

  it('opens an Instance’s to-dos from its link, and marks that link current', async () => {
    await draw(heard([ada]));
    await act(async () => link('work').click());
    await settle();
    expect(page().querySelector('h1')?.textContent).toBe('work');
    expect(page().textContent).toContain('Ada-MacBook');
    expect(
      page().querySelector(
        'input[aria-label="New to-do in work on Ada-MacBook"]',
      ),
    ).not.toBeNull();
    expect(link('work').getAttribute('aria-current')).toBe('page');
    expect(link('home').getAttribute('aria-current')).toBeNull();
  });

  it('shows the shape of its rows until the Instances are heard', async () => {
    await draw(Stream.never);
    expect(nested().querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(nested().querySelectorAll('a')).toHaveLength(0);
  });

  it('says so when no Computer runs Todos', async () => {
    await draw(heard([]));
    expect(nested().textContent).toContain('No Computer runs Todos');
    expect(nested().querySelectorAll('a')).toHaveLength(0);
  });
});
