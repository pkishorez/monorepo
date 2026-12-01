import { Effect, Exit, Layer, Scope, Stream } from 'effect';
import { MotionGlobalConfig } from 'motion/react';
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
import { fakeServer } from '../../../fake.ts';
import video from '../../index.ts';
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

const Home = Page.define({ path: '/' });
const App = Page.define({ pages: { Home, video: video.page } });
const AppLive = App.build({
  pages: { Home: Home.build(), video: video.live },
});
const AppView = View.make(AppLive, (self) =>
  self.children.video ? (
    <>
      <aside>
        <video.Nested instance={self.children.video} />
      </aside>
      <main>
        <video.View instance={self.children.video} />
      </main>
    </>
  ) : null,
);
const Routes = Router.define(App);
const RouterView = Router.view(Routes, AppView);

const tick = () => act(() => new Promise((done) => setTimeout(done, 20)));
const until = async (test: () => boolean) => {
  for (let i = 0; i < 200 && !test(); i++) await tick();
  expect(test()).toBe(true);
};

let host: HTMLDivElement;
let root: Root;
let scope: Scope.Closeable;
let count = 0;

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  scope = Effect.runSync(Scope.make());
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  await Effect.runPromise(Scope.close(scope, Exit.void));
  MotionGlobalConfig.instantAnimations = false;
});

const draw = async (instances: Stream.Stream<PluginInstances>) => {
  count += 1;
  const protocol = await Effect.runPromise(
    inTab(fakeServer as unknown as AnyPluginServer, {
      database: `video-view-test-${count}`,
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
  const layer = Replicas.layer(video.replicas).pipe(
    Layer.provideMerge(Layer.merge(links, MemoryStore.make())),
  );
  const Drawn = View.app(RouterView, {
    name: `video-view-${count}`,
    layer,
    input: () => RouterView.startAt('/plugins/video'),
  });
  await act(async () => root.render(<Drawn />));
};

const heard = (computers: ReadonlyArray<UiComputer>) =>
  Stream.concat(Stream.make(listed(computers)), Stream.never);

const nested = () => host.querySelector('aside')!;
const page = () => host.querySelector('main')!;
const links = () => [...nested().querySelectorAll('a')];
const link = (href: string) =>
  links().find((each) => each.getAttribute('href') === href);

const DONE = '/plugins/video/ada/default/seedDone001';

describe('the video page area and nested panel', () => {
  it('lists every video under its Computer, beside a page that asks for one', async () => {
    await draw(heard([ADA]));
    expect(nested().querySelector('h2')?.textContent).toBe('Videos');
    await until(() => link(DONE) !== undefined);
    expect(nested().textContent).toContain('Ada-MacBook');
    expect(link(DONE)?.getAttribute('aria-current')).toBeNull();
    expect(
      nested().querySelector('button[aria-label="New video"]'),
    ).not.toBeNull();
    expect(page().querySelector('h1')?.textContent).toBe('Video');
    await until(() => page().textContent?.includes('Pick a video') === true);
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
