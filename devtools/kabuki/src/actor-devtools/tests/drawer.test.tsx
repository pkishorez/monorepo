import { Schema } from 'effect';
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

it('runs an action of the app from the drawer', async () => {
  await open();
  await see('Note');
  await press('Pin');
  await until(() =>
    document.querySelector('#note')?.textContent?.includes('pinned'),
  );
  await until(() => named('Pin')?.disabled);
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
  await press('Run');
  await until(() =>
    document.querySelector('#note')?.textContent?.includes('Buy bread'),
  );
});

it('has the Fake world tab only when the app runs in one', async () => {
  await open();
  const tabs = () =>
    [...document.querySelectorAll('[role=tab]')].map(
      (tab) => tab.firstChild?.textContent,
    );
  expect(tabs()).toEqual(['Outline', 'Remote']);
  act(() => root.unmount());
  root = createRoot(host);
  localStorage.clear();
  await open(lampWorld());
  await until(() => tabs().length === 3);
  expect(tabs()).toEqual(['Outline', 'Fake world', 'Remote']);
});
