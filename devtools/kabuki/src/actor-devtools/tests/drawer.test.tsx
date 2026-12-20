import { Effect, Fiber, Layer, Schema } from 'effect';
import { MotionGlobalConfig } from 'motion/react';
import { act } from 'react';
import { createRoot } from 'react-dom/client';
import type { Root } from 'react-dom/client';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { KabukiDevtools } from '../../app.tsx';
import { lampWorld } from '../../services/kabuki-session/tests/lamp.ts';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

Object.assign(HTMLElement.prototype, {
  showPopover(this: HTMLElement) {
    this.style.display = 'block';
  },
  hidePopover() {},
  getAnimations: () => [],
});

const Note = Actor.define('Note', {
  model: { text: Schema.String, pinned: Schema.Boolean },
  message: {
    Pinned: Schema.Struct({}).annotate({
      title: 'Pin',
      description: 'Keeps the note on top',
    }),
    Written: Schema.Struct({ text: Schema.String }).annotate({
      title: 'Write',
      description: 'Puts other words in the note',
    }),
  },
}).build({
  init: () => ({ model: { text: 'Buy milk', pinned: false } }),
  on: {
    Pinned: () => ({ model: { pinned: true } }),
    Written: ({ text }) => ({ model: { text } }),
  },
});

const NoteView = View.make(Note, ({ model }) => (
  <p id="note">
    {model.text}
    {model.pinned && ', pinned'}
  </p>
));

let host: HTMLDivElement;
let root: Root;

beforeEach(() => {
  MotionGlobalConfig.instantAnimations = true;
  localStorage.clear();
  window.matchMedia = (query: string) =>
    ({
      matches: query.includes('reduced-motion'),
      media: query,
      addEventListener() {},
      removeEventListener() {},
    }) as unknown as MediaQueryList;
  globalThis.ResizeObserver = class {
    observe() {}
    unobserve() {}
    disconnect() {}
  };
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
});

afterEach(() => {
  act(() => root.unmount());
  host.remove();
  MotionGlobalConfig.instantAnimations = false;
});

const named = (name: string) =>
  [...document.querySelectorAll('button')].find(
    (each) =>
      (each.getAttribute('aria-label') ?? each.textContent?.trim()) === name,
  );

const until = (found: () => unknown) =>
  vi.waitFor(async () => {
    await act(() => new Promise((resolve) => setTimeout(resolve, 10)));
    if (!found()) throw new Error('not yet');
  }, 4000);

const press = async (name: string) => {
  await until(() => named(name));
  await act(async () => named(name)!.click());
};

const see = async (actor: string) => {
  const label = () =>
    [...document.querySelectorAll('button')]
      .map((each) => each.getAttribute('aria-label') ?? '')
      .find((each) => each.startsWith(`Actions of ${actor}`));
  await until(label);
  await press(label()!);
};

const open = async (world?: ReturnType<typeof lampWorld>) => {
  const App = View.app(NoteView, { name: `note-${Math.random()}` });
  const Page = () => (
    <KabukiDevtools
      runtime={App.useRuntime()}
      {...(world ? { world } : {})}
      storageKey="note:devtools"
    >
      <App />
    </KabukiDevtools>
  );
  await act(async () => root.render(<Page />));
  await press('Open DevTools');
};

it('runs an action of the app from the Panel', async () => {
  await open();
  await see('Note');
  await press('Send Pin');
  await until(() =>
    document.querySelector('#note')?.textContent?.includes('pinned'),
  );
  await until(() => named('Send Pin')?.disabled);
});

it('asks for what an action needs, in a dialog', async () => {
  await open();
  await see('Note');
  await press('Write…');
  await until(() => document.querySelector('[role=dialog] input'));
  const field = document.querySelector<HTMLInputElement>(
    '[role=dialog] input',
  )!;
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.set!.call(field, 'Buy bread');
    field.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await press('Send');
  await until(() =>
    document.querySelector('#note')?.textContent?.includes('Buy bread'),
  );
});

it('has the Scenes tab when the app has Scenes, and the World tab once its Fakes run', async () => {
  await open();
  const tabs = () =>
    [...document.querySelectorAll('[role=tab]')].map(
      (tab) => tab.firstChild?.textContent,
    );
  expect(tabs()).toEqual(['Inside', 'Remote']);
  act(() => root.unmount());
  root = createRoot(host);
  localStorage.clear();
  const world = lampWorld();
  await open(world);
  await until(() => tabs().length === 3);
  expect(tabs()).toEqual(['Scenes', 'Inside', 'Remote']);
  const running = Effect.runFork(Layer.launch(world.layer));
  await until(() => tabs().length === 4);
  expect(tabs()).toEqual(['Scenes', 'World', 'Inside', 'Remote']);
  await Effect.runPromise(Fiber.interrupt(running));
});

it('opens at the first tab when the one kept is no longer there', async () => {
  localStorage.setItem(
    'note:devtools',
    JSON.stringify({ size: 'half', tab: 'outline' }),
  );
  await open();
  await until(() => document.querySelector('[role=tab][aria-selected=true]'));
  expect(
    document.querySelector('[role=tab][aria-selected=true]')?.firstChild
      ?.textContent,
  ).toBe('Inside');
});

it('draws no Panel in a page DevTools embeds', async () => {
  const page = location.href;
  history.replaceState(null, '', '/?kabuki-embedded=1');
  try {
    const App = View.app(NoteView, { name: `note-${Math.random()}` });
    const Page = () => (
      <KabukiDevtools runtime={App.useRuntime()} storageKey="note:devtools">
        <App />
      </KabukiDevtools>
    );
    await act(async () => root.render(<Page />));
    await until(() => document.querySelector('#note'));
    await act(() => new Promise((resolve) => setTimeout(resolve, 50)));
    expect(named('Open DevTools')).toBeUndefined();
  } finally {
    history.replaceState(null, '', page);
  }
});
