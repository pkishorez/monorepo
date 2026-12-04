import { Effect, Exit, Layer, Scope, Stream, SubscriptionRef } from 'effect';
import { MotionGlobalConfig } from 'motion/react';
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
import { fakeServer } from '../../../server/fake.ts';
import videoPage from '../../page.tsx';
import { ADA } from './world.ts';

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

const listed = (computers: ReadonlyArray<UiComputer>): PluginInstances => ({
  online: true,
  live: true,
  savedAt: 1_000,
  origins: Object.fromEntries(computers.map(({ id }) => [id, null])),
  computers,
});

const tick = () => act(() => new Promise((done) => setTimeout(done, 20)));
const until = async (test: () => boolean) => {
  for (let i = 0; i < 200 && !test(); i++) await tick();
  expect(test()).toBe(true);
};

let host: HTMLDivElement;
let root: Root;
let scope: Scope.Closeable;
let count = 0;
let moved: Array<{ readonly path: string; readonly replace: boolean }>;
let shownAt: SubscriptionRef.SubscriptionRef<string>;

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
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
  MotionGlobalConfig.instantAnimations = false;
});

const STATE: SandboxState = {
  path: '/',
  theme: 'light',
  palette: 'light',
  title: 'Video',
  computer: { id: '', name: '' },
};

const draw = async (instances: Stream.Stream<PluginInstances>) => {
  count += 1;
  const protocol = await Effect.runPromise(
    inTab(fakeServer as unknown as AnyPluginServer, {
      database: `video-view-test-${count}`,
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
  const Nested = videoPage.Nested!;
  shownAt = path;
  await act(async () =>
    root.render(
      <>
        <aside>
          <HostProvider page={videoPage} wires={wires}>
            <Nested />
          </HostProvider>
        </aside>
        <main>
          <HostProvider page={videoPage} wires={wires}>
            <videoPage.Page />
          </HostProvider>
        </main>
      </>,
    ),
  );
  await until(() => nested().childElementCount > 0);
};

const heard = (computers: ReadonlyArray<UiComputer>) =>
  Stream.concat(Stream.make(listed(computers)), Stream.never);

const nested = () => host.querySelector('aside')!;
const page = () => host.querySelector('main')!;
const links = () => [...nested().querySelectorAll('a')];
const link = (href: string) =>
  links().find((each) => each.getAttribute('href') === href);

const DONE = '/ada/default/seedDone001';
const STOPPED = '/ada/default/seedStop001';

describe('the video page area and nested panel', () => {
  it('lists every video under its Computer, and opens the first in place of its root', async () => {
    await draw(heard([ADA]));
    expect(nested().querySelector('h2')?.textContent).toBe('Videos');
    await until(() => link(DONE) !== undefined);
    expect(nested().textContent).toContain('Ada-MacBook');
    expect(
      nested().querySelector('button[aria-label="New video"]'),
    ).not.toBeNull();
    await until(() => links()[0]?.getAttribute('aria-current') === 'page');
    expect(page().textContent).not.toContain('Pick a video');
  });

  it('opens a video from its link, as a page of its own, and marks that link current', async () => {
    await draw(heard([ADA]));
    await until(() => link(DONE) !== undefined);
    await act(async () => link(DONE)!.click());
    await until(() => link(DONE)?.getAttribute('aria-current') === 'page');
    expect(page().querySelectorAll('section[data-place="page"]')).toHaveLength(
      1,
    );
    expect(page().textContent).not.toContain('Pick a video');
    expect(page().textContent).toContain('Ada-MacBook · default');
  });

  it('asks the App to move to each video it opens, and follows the App back', async () => {
    await draw(heard([ADA]));
    await until(() => link(STOPPED) !== undefined);
    await until(() => links()[0]?.getAttribute('aria-current') === 'page');
    const first = links()[0]!.getAttribute('href')!;
    expect(moved.at(-1)).toEqual({ path: first, replace: true });
    await act(async () => link(STOPPED)!.click());
    await until(() => link(STOPPED)?.getAttribute('aria-current') === 'page');
    expect(moved.at(-1)).toEqual({ path: STOPPED, replace: false });
    await act(() => Effect.runPromise(SubscriptionRef.set(shownAt, first)));
    await until(() => link(first)?.getAttribute('aria-current') === 'page');
    expect(link(STOPPED)?.getAttribute('aria-current')).toBeNull();
  });

  it('shows the shape of its rows until the Instances are heard', async () => {
    await draw(Stream.never);
    expect(nested().querySelector('[aria-busy="true"]')).not.toBeNull();
    expect(links()).toHaveLength(0);
  });

  it('says so when no Computer runs Video', async () => {
    await draw(heard([]));
    await until(
      () => nested().textContent?.includes('No Computer runs Video') === true,
    );
    expect(links()).toHaveLength(0);
    expect(page().textContent).toContain('No Computer runs Video');
  });
});
