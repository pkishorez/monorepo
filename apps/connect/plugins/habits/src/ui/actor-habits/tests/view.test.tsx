import { Effect, Exit, Scope, Stream, SubscriptionRef } from 'effect';
import { act } from 'react';
import { createRoot, type Root } from 'react-dom/client';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { AnyPluginServer } from '@kestack/connect-plugin';
import {
  HostProvider,
  type HostWires,
  SandboxApi,
  type SandboxState,
} from '@kestack/connect-plugin/ui';
import { inTab } from '@kestack/connect-plugin/tab';
import { client as inProcess } from '@kestack/rpc-toolkit/rpc/in-process';
import { Memory } from '@kestack/std-toolkit/db/memory';
import { dayOf } from '@kestack/connect-plugin-habits/api';
import habitsServer from '../../../server/index.ts';
import habitsPage from '../../page.tsx';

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

const STATE: SandboxState = {
  path: '/',
  theme: 'light',
  palette: 'light',
  title: 'Habits',
  computer: { id: 'ada', name: 'Ada-MacBook' },
};

const tick = () => act(() => new Promise((done) => setTimeout(done, 0)));
const settle = async () => {
  for (let i = 0; i < 10; i++) await tick();
};

let host: HTMLDivElement;
let root: Root;
let scope: Scope.Closeable;
let moved: Array<{ readonly path: string; readonly replace: boolean }>;
let toasts: Array<{ readonly text: string; readonly tone: string }>;
let asked: Array<string>;
let shownAt: SubscriptionRef.SubscriptionRef<string>;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  scope = Effect.runSync(Scope.make());
  moved = [];
  toasts = [];
  asked = [];
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  await Effect.runPromise(Scope.close(scope, Exit.void));
});

const draw = async (at = '/') => {
  const protocol = await Effect.runPromise(
    inTab(habitsServer as unknown as AnyPluginServer, {
      database: 'habits-view-test',
      table: (source) => Memory.bind(source).layer,
    }).pipe(Effect.orDie, Scope.provide(scope)),
  );
  const path = await Effect.runPromise(SubscriptionRef.make(at));
  shownAt = path;
  const wires: HostWires = {
    host: inProcess(
      SandboxApi,
      SandboxApi.toLayer({
        Watch: () =>
          SubscriptionRef.changes(path).pipe(
            Stream.map((now) => ({ ...STATE, path: now })),
          ),
        Navigate: (move) =>
          Effect.andThen(
            Effect.sync(() => void moved.push(move)),
            SubscriptionRef.set(path, move.path),
          ),
        Toast: ({ text, tone }) =>
          Effect.sync(() => void toasts.push({ text, tone })),
        Confirm: ({ title }) =>
          Effect.sync(() => {
            asked.push(title);
            return true;
          }),
        Copy: () => Effect.void,
        Open: () => Effect.void,
      }),
    ),
    api: protocol,
    account: null,
  };
  await act(async () =>
    root.render(
      <HostProvider page={habitsPage} wires={wires}>
        <habitsPage.Page />
      </HostProvider>,
    ),
  );
  await settle();
};

const field = (label: string) =>
  host.querySelector<HTMLInputElement>(`input[aria-label="${label}"]`)!;

const button = (text: string) =>
  [...host.querySelectorAll('button')].find(
    (each) =>
      each.textContent === text || each.getAttribute('aria-label') === text,
  )!;

const row = (name: string) =>
  [...host.querySelectorAll('li > button')].find((each) =>
    each.querySelector('span')?.textContent?.startsWith(name),
  ) as HTMLButtonElement;

const type = async (input: HTMLInputElement, text: string) => {
  await act(async () => {
    Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.set!.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

const press = async (target: HTMLElement) => {
  await act(async () => target.click());
  await settle();
};

const add = async (name: string) => {
  await type(field('New habit'), name);
  await press(button('Add habit'));
};

const todayButton = () =>
  host.querySelector<HTMLButtonElement>('button[aria-label$=", today"]')!;

describe('the Habits page in its Sandbox', () => {
  it('says there are no habits yet, then lists one added', async () => {
    await draw();
    expect(host.querySelector('h1')?.textContent).toBe('Habits');
    expect(host.textContent).toContain('No habits yet');
    await add('Read 20 pages');
    expect(host.textContent).toContain('Read 20 pages');
    expect(host.textContent).toContain('No streak yet');
    expect(field('New habit').value).toBe('');
  });

  it('ticks today off at once, and keeps it once the Computer has it', async () => {
    await draw();
    await add('Walk');
    expect(todayButton().getAttribute('aria-pressed')).toBe('false');
    await press(todayButton());
    expect(todayButton().getAttribute('aria-pressed')).toBe('true');
    expect(host.textContent).toContain('1 day in a row');
    expect(todayButton().getAttribute('aria-label')).toContain(', today');
  });

  it('opens a habit’s page from its row, with its streaks and twelve weeks', async () => {
    await draw();
    await add('Stretch');
    await press(todayButton());
    await press(row('Stretch'));
    expect(moved.at(-1)?.path).toMatch(/^\/h\/.+/);
    expect(moved.at(-1)?.replace).toBe(false);
    expect(host.querySelector('h1')?.textContent).toBe('Stretch');
    expect(host.textContent).toContain('Current streak');
    expect(host.textContent).toContain('Last 12 weeks');
    expect(host.textContent).toContain('1 day done');
    expect(
      host.querySelector(
        `[title="${new Intl.DateTimeFormat(undefined, {
          weekday: 'long',
          day: 'numeric',
          month: 'long',
          timeZone: 'UTC',
        }).format(new Date(`${dayOf(new Date())}T00:00:00Z`))}"]`,
      )?.className,
    ).toContain('bg-primary');
  });

  it('renames a habit on its page', async () => {
    await draw();
    await add('Swim');
    await press(row('Swim'));
    await press(button('Rename'));
    const name = host.querySelector<HTMLInputElement>('form input')!;
    expect(name.value).toBe('Swim');
    await type(name, 'Swim 1 km');
    await press(button('Save name'));
    expect(host.querySelector('h1')?.textContent).toBe('Swim 1 km');
  });

  it('deletes a habit once confirmed, and goes back to the list', async () => {
    await draw();
    await add('Floss');
    await press(row('Floss'));
    await press(button('Delete habit'));
    expect(asked).toEqual(['Delete “Floss”?']);
    expect(moved.at(-1)).toEqual({ path: '/', replace: false });
    expect(host.querySelector('h1')?.textContent).toBe('Habits');
    expect(host.textContent).toContain('No habits yet');
    expect(toasts).toEqual([]);
  });

  it('says a habit is gone when the App opens one that is not there', async () => {
    await draw('/h/nope');
    expect(host.textContent).toContain('This habit is gone');
    await press(button('Back to habits'));
    expect(moved.at(-1)).toEqual({ path: '/', replace: false });
    expect(host.textContent).toContain('No habits yet');
  });

  it('follows the App back to the list', async () => {
    await draw();
    await add('Read');
    await press(row('Read'));
    await act(() => Effect.runPromise(SubscriptionRef.set(shownAt, '/')));
    await settle();
    expect(host.querySelector('h1')?.textContent).toBe('Habits');
  });
});
