import { Effect, Fiber, Layer, Schema } from 'effect';
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { KabukiPanel } from '../app.tsx';
import { Over } from '../over.tsx';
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

const draw = async () => {
  const world = lampWorld();
  const running = Effect.runFork(Layer.launch(world.layer));
  const App = View.app(NoteView, { name: `note-${Math.random()}` });
  const Page = () => (
    <>
      <App />
      <Over
        runtime={App.useRuntime()}
        world={world}
        storageKey={KEY}
        shortcut="ctrl+/"
      />
    </>
  );
  await act(async () => root.render(<Page />));
  await until(() => document.querySelector('[data-slot="devtools-overlay"]'));
  return () => Effect.runPromise(Fiber.interrupt(running));
};

const shortcut = () =>
  act(async () => {
    window.dispatchEvent(
      new KeyboardEvent('keydown', { key: '/', ctrlKey: true, bubbles: true }),
    );
  });

it('opens with Ctrl /, and closes with its button, which it remembers', async () => {
  const end = await draw();
  expect(isOpen()).toBe(false);
  await shortcut();
  await until(isOpen);
  await until(() => button('New flow'));
  await press('Hide the flows');
  await until(() => !isOpen());
  expect(JSON.parse(localStorage.getItem(KEY)!)).toMatchObject({
    shown: 'Closed',
  });
  await end();
});

it('opens as it was left, and closes with a tap beside it', async () => {
  localStorage.setItem(
    KEY,
    JSON.stringify({ shown: 'Open', button: { x: 0, y: 1 } }),
  );
  const end = await draw();
  await until(isOpen);
  await act(async () =>
    document.querySelector<HTMLElement>('[data-slot="flows-dim"]')!.click(),
  );
  await until(() => !isOpen());
  await end();
});

it('draws the panel where a page puts it', async () => {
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
