import { Effect, Fiber, Layer, Schema } from 'effect';
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { KabukiDevtools, KabukiPanel } from '../app.tsx';
import { lampWorld } from '../services/kabuki-session/tests/lamp.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

Object.assign(HTMLElement.prototype, {
  showPopover(this: HTMLElement) {
    this.style.display = 'block';
  },
  hidePopover() {},
  getAnimations: () => [],
});

const KEY = 'note:devtools';

const Note = Actor.define('Note', {
  model: { text: Schema.String, pinned: Schema.Boolean },
  message: {
    Pinned: Schema.Struct({}).annotate({
      title: 'Pin',
      description: 'Keeps the note on top',
    }),
  },
}).build({
  init: () => ({ model: { text: 'Buy milk', pinned: false } }),
  on: { Pinned: () => ({ model: { pinned: true } }) },
});

const NoteView = View.make(Note, ({ model }) => (
  <p id="note">
    {model.text}
    {model.pinned && ', pinned'}
  </p>
));

let host: HTMLDivElement;
let root: Root;

const screenAs = (large: boolean) =>
  vi.stubGlobal(
    'matchMedia',
    (query: string) =>
      ({
        matches:
          query.includes('reduced-motion') ||
          (large && query.includes('min-width')),
        media: query,
        addEventListener() {},
        removeEventListener() {},
      }) as unknown as MediaQueryList,
  );

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  localStorage.clear();
  screenAs(false);
  vi.stubGlobal(
    'ResizeObserver',
    class {
      observe() {}
      unobserve() {}
      disconnect() {}
    },
  );
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  document.body.replaceChildren();
  MotionGlobalConfig.instantAnimations = false;
  vi.unstubAllGlobals();
});

const button = (name: string) =>
  [...document.querySelectorAll('button')].find(
    (each) =>
      (each.getAttribute('aria-label') ?? each.textContent?.trim()) === name,
  );

const until = (found: () => unknown) =>
  vi.waitFor(async () => {
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
    if (!found()) throw new Error('not yet');
  }, 15_000);

const press = async (name: string) => {
  await until(() => button(name) && !button(name)!.closest('[inert]'));
  await act(async () => button(name)!.click());
};

const isOpen = () =>
  document.querySelector('[data-slot="devtools-overlay"]:not([data-away])') !==
  null;

const draw = async (
  given: {
    readonly world?: ReturnType<typeof lampWorld>;
    readonly button?: boolean;
  } = {},
) => {
  const App = View.app(NoteView, { name: `note-${Math.random()}` });
  const Page = () => (
    <KabukiDevtools runtime={App.useRuntime()} storageKey={KEY} {...given}>
      <App />
    </KabukiDevtools>
  );
  await act(async () => root.render(<Page />));
  await until(() => document.querySelector('[data-slot="devtools-overlay"]'));
};

const shortcut = () =>
  act(async () => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: '/', ctrlKey: true, bubbles: true }),
    );
  });

it('opens with Ctrl /, runs an action of an Actor, and closes', async () => {
  await draw();
  expect(isOpen()).toBe(false);
  await shortcut();
  await until(isOpen);
  await press('Open Note');
  await press('Send Pin');
  await until(() =>
    document.querySelector('#note')?.textContent?.includes('pinned'),
  );
  await press('Close DevTools');
  await until(() => !isOpen());
  expect(JSON.parse(localStorage.getItem(KEY)!)).toMatchObject({
    open: false,
  });
});

it('opens as it was left', async () => {
  localStorage.setItem(
    KEY,
    JSON.stringify({ open: true, width: 500, tab: 'gone' }),
  );
  await draw();
  await until(isOpen);
  await until(() => document.querySelector('[role=tab][aria-selected=true]'));
  expect(
    document
      .querySelector('[role=tab][aria-selected=true]')
      ?.getAttribute('aria-label'),
  ).toBe('Actors');
});

it('has a corner button on a desktop only when asked for one', async () => {
  screenAs(true);
  await draw();
  expect(button('Open DevTools')).toBeUndefined();
  act(() => root.unmount());
  root = createRoot(host);
  await draw({ button: true });
  await press('Open DevTools');
  await until(isOpen);
  expect(document.body.style.paddingRight).toBe('400px');
});

it('has the Scenes and World tabs once the app runs on fakes', async () => {
  localStorage.setItem(
    KEY,
    JSON.stringify({ open: true, width: 400, tab: 'actors' }),
  );
  const tabs = () =>
    [...document.querySelectorAll('[role=tab]')].map((tab) =>
      tab.getAttribute('aria-label'),
    );
  const world = lampWorld();
  await draw({ world });
  await until(() => tabs().length === 3);
  expect(tabs()).toEqual(['Actors', 'Scenes', 'Console']);
  const running = Effect.runFork(Layer.launch(world.layer));
  await until(() => tabs().length === 4);
  expect(tabs()).toEqual(['Actors', 'Scenes', 'World', 'Console']);
  await Effect.runPromise(Fiber.interrupt(running));
});

it('draws the Inspector where a page puts it', async () => {
  const App = View.app(NoteView, { name: `note-${Math.random()}` });
  const Page = () => {
    const runtime = App.useRuntime();
    return (
      <>
        <App />
        <KabukiPanel runtime={runtime} />
      </>
    );
  };
  await act(async () => root.render(<Page />));
  await press('Open Note');
  await until(() => document.querySelector('h2')?.textContent === 'Note');
});

it('has no DevTools in a build until the page is opened with the switch', async () => {
  vi.stubEnv('PROD', true);
  const App = View.app(NoteView, { name: `note-${Math.random()}` });
  const Page = () => (
    <KabukiDevtools runtime={App.useRuntime()} storageKey={KEY}>
      <App />
    </KabukiDevtools>
  );
  try {
    await act(async () => root.render(<Page />));
    await shortcut();
    expect(document.querySelector('[data-slot="devtools-overlay"]')).toBeNull();
    act(() => root.unmount());
    root = createRoot(document.body.appendChild(document.createElement('div')));
    history.replaceState(null, '', '/?devtools=secret');
    await act(async () => root.render(<Page />));
    await until(() => document.querySelector('[data-slot="devtools-overlay"]'));
  } finally {
    history.replaceState(null, '', '/');
    sessionStorage.clear();
    vi.unstubAllEnvs();
  }
});
