import { Effect, Exit, Layer, Scope, Stream, SubscriptionRef } from 'effect';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AnyPluginServer } from '@kestack/connect-plugin';
import {
  HostProvider,
  type HostWires,
  type PluginInstances,
  PluginLinks,
  SandboxApi,
  type SandboxState,
  type UiComputer,
} from '@kestack/connect-plugin/ui';
import { inTab } from '@kestack/connect-plugin/tab';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import todosServer from '../../../server/index.ts';
import { client as inProcess } from '@kestack/rpc-toolkit/rpc/in-process';
import todosPage from '../../page.tsx';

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

const tick = () => act(() => new Promise((done) => setTimeout(done, 0)));
const settle = async () => {
  for (let i = 0; i < 10; i++) await tick();
};

let host: HTMLDivElement;
let root: Root;
let scope: Scope.Closeable;
let moved: Array<{ readonly path: string; readonly replace: boolean }>;
let shownAt: SubscriptionRef.SubscriptionRef<string>;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  scope = Effect.runSync(Scope.make());
  moved = [];
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  await Effect.runPromise(Scope.close(scope, Exit.void));
});

const STATE: SandboxState = {
  path: '/',
  theme: 'light',
  palette: 'light',
  title: 'Todos',
  computer: { id: '', name: '' },
};

const draw = async (instances: Stream.Stream<PluginInstances>) => {
  const protocol = await Effect.runPromise(
    inTab(todosServer as unknown as AnyPluginServer, {
      database: 'todos-view-test',
      table: (source) => Memory.bind(source).layer,
    }).pipe(Effect.orDie, Scope.provide(scope)),
  );
  const path = await Effect.runPromise(SubscriptionRef.make('/'));
  const links = Layer.succeed(
    PluginLinks,
    PluginLinks.of({
      instances: () => instances,
      protocol: () => protocol,
      status: () => Effect.void,
    }),
  );
  const wires: HostWires = {
    host: inProcess(
      SandboxApi,
      SandboxApi.toLayer({
        Watch: () =>
          SubscriptionRef.changes(path).pipe(
            Stream.map((at) => ({ ...STATE, path: at })),
          ),
        Navigate: (move) =>
          Effect.andThen(
            Effect.sync(() => void moved.push(move)),
            SubscriptionRef.set(path, move.path),
          ),
        Toast: () => Effect.void,
        Confirm: () => Effect.succeed(true),
        Copy: () => Effect.void,
        Open: () => Effect.void,
      }),
    ),
    api: null,
    account: Layer.merge(links, MemoryStore.make()),
  };
  const Nested = todosPage.Nested!;
  shownAt = path;
  await act(async () =>
    root.render(
      <>
        <aside>
          <HostProvider page={todosPage} wires={wires}>
            <Nested />
          </HostProvider>
        </aside>
        <main>
          <HostProvider page={todosPage} wires={wires}>
            <todosPage.Page />
          </HostProvider>
        </main>
      </>,
    ),
  );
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
  it('lists each Instance under its Computer, and opens the first in place of its root', async () => {
    await draw(heard([ada]));
    await settle();
    expect(nested().querySelector('h2')?.textContent).toBe('Todos');
    expect(nested().textContent).toContain('Ada-MacBook');
    expect(link('work').getAttribute('href')).toBe('/ada/work');
    expect(moved.at(-1)).toEqual({ path: '/ada/work', replace: true });
    expect(link('home').textContent).toContain('Failed');
    expect(link('work').getAttribute('aria-current')).toBe('page');
    expect(page().querySelector('h1')?.textContent).toBe('work');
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

  it('follows the App back to an Instance it showed before', async () => {
    await draw(heard([ada]));
    await act(async () => link('home').click());
    await settle();
    expect(page().querySelector('h1')?.textContent).toBe('home');
    expect(moved.at(-1)).toEqual({ path: '/ada/home', replace: false });
    await act(() =>
      Effect.runPromise(SubscriptionRef.set(shownAt, '/ada/work')),
    );
    await settle();
    expect(page().querySelector('h1')?.textContent).toBe('work');
    expect(link('work').getAttribute('aria-current')).toBe('page');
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
