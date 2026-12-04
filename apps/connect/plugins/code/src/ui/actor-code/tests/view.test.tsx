import { Effect, Exit, Layer, Scope, Stream, SubscriptionRef } from 'effect';
import { RpcClient } from 'effect/rpc';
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
import { client as inProcess } from '@kestack/rpc-toolkit/rpc/in-process';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { MemoryStore } from '@kestack/std-toolkit/replica/memory';
import { GestureProvider } from '@kestack/use-gesture';
import { fakeServerWith } from '../../../server/fake.ts';
import { CodeApi } from '../../../contract/index.ts';
import codePage from '../../page.tsx';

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
  instances: [{ name: 'default', status: { _tag: 'Ready' }, reachable: true }],
};

const listed: PluginInstances = {
  online: true,
  live: true,
  savedAt: 1_000,
  origins: { ada: null },
  computers: [ada],
};

const SETTINGS = {
  model: 'default',
  effort: null,
  permission: 'auto',
} as const;

const STATE: SandboxState = {
  path: '/',
  theme: 'light',
  palette: 'light',
  title: 'Code',
  computer: { id: '', name: '' },
};

const tick = () => act(() => new Promise((done) => setTimeout(done, 0)));
const until = async (test: () => boolean) => {
  for (let i = 0; i < 200 && !test(); i++) await tick();
  expect(test()).toBe(true);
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

const seeded = Effect.gen(function* () {
  const protocol = yield* inTab(
    fakeServerWith({ linger: '1 millis' }) as unknown as AnyPluginServer,
    {
      database: `code-view-test-${Math.random()}`,
      table: (source) => Memory.bind(source).layer,
    },
  ).pipe(Effect.orDie);
  const api = yield* RpcClient.make(CodeApi).pipe(
    Effect.provideContext(yield* Layer.build(protocol)),
  );
  yield* api.Harnesses().pipe(
    Stream.filter((cards) =>
      cards.some(
        ({ harness, found }) => harness === 'claude' && found._tag === 'Ready',
      ),
    ),
    Stream.runHead,
  );
  yield* api.EnableHarness({ harness: 'claude' });
  const project = yield* api.OpenProject({ path: '~/code/app' });
  const texts = ['Fix the login form', 'Add dark mode'];
  for (const [at, text] of texts.entries())
    yield* Stream.runDrain(
      api.StartSession({
        id: `S${at}`,
        project: project.value.id,
        where: { _tag: 'Here' },
        harness: 'claude',
        settings: SETTINGS,
        text,
        attachments: [],
      }),
    );
  yield* api.Sessions({ '>': null }).pipe(
    Stream.scan(
      () => new Map<string, string>(),
      (titles, batch) => {
        const next = new Map(titles);
        for (const { value } of batch) next.set(value.id, value.title);
        return next;
      },
    ),
    Stream.filter(
      (titles) =>
        titles.size === texts.length &&
        [...titles.values()].every((title) => !texts.includes(title)),
    ),
    Stream.runHead,
  );
  return protocol;
});

const draw = async () => {
  const protocol = await Effect.runPromise(seeded.pipe(Scope.provide(scope)));
  const path = await Effect.runPromise(SubscriptionRef.make('/'));
  shownAt = path;
  const links = Layer.succeed(
    PluginLinks,
    PluginLinks.of({
      instances: () => Stream.concat(Stream.make(listed), Stream.never),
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
  const Nested = codePage.Nested!;
  await act(async () =>
    root.render(
      <GestureProvider>
        <aside>
          <HostProvider page={codePage} wires={wires}>
            <Nested />
          </HostProvider>
        </aside>
        <main>
          <HostProvider page={codePage} wires={wires}>
            <codePage.Page />
          </HostProvider>
        </main>
      </GestureProvider>,
    ),
  );
};

const nested = () => host.querySelector('aside')!;
const page = () => host.querySelector('main')!;
const hrefs = () =>
  [...nested().querySelectorAll('[data-session] a')].map((each) =>
    each.getAttribute('href'),
  );
const pageTitle = () => page().querySelector('h1')?.textContent ?? '';
const opened = () =>
  moved.find(({ path }) => path.startsWith('/ada/default/sessions/'));
const titleOf = (path: string) =>
  nested()
    .querySelector(`[data-session="${path.split('/').at(-1)}"] a`)
    ?.textContent?.split(' · ')[0] ?? null;

describe('the code page area and nested panel', () => {
  it('lists the Sessions by paths inside the Plugin, and opens one in place of its root', async () => {
    await draw();
    await until(() => hrefs().length === 2);
    expect(hrefs().toSorted()).toEqual([
      '/ada/default/sessions/S0',
      '/ada/default/sessions/S1',
    ]);
    await until(() => opened() !== undefined);
    expect(opened()?.replace).toBe(true);
    const title = titleOf(opened()!.path);
    await until(() => title !== null && pageTitle() === title);
  });

  it('opens the settings from the panel, and follows the App back to the Session', async () => {
    await draw();
    await until(() => opened() !== undefined);
    const session = opened()!.path;
    const title = titleOf(session);
    await until(() => pageTitle() === title);
    const settings = nested().querySelector<HTMLAnchorElement>(
      'a[aria-label="Code settings"]',
    )!;
    expect(settings.getAttribute('href')).toBe('/settings');
    await act(async () => settings.click());
    await until(() => pageTitle() === 'Code settings');
    expect(moved.at(-1)).toEqual({ path: '/settings', replace: false });
    await act(() => Effect.runPromise(SubscriptionRef.set(shownAt, session)));
    await until(() => pageTitle() === title);
  });
});
