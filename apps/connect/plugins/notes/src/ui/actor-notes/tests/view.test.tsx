import { Effect, Exit, Layer, Scope, Stream, SubscriptionRef } from 'effect';
import { RpcClient } from 'effect/rpc';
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
import { NotesApi } from '@kestack/connect-plugin-notes/api';
import notesServer from '../../../server/index.ts';
import notesPage from '../../page.tsx';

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

const tick = () => act(() => new Promise((done) => setTimeout(done, 0)));
const settle = async () => {
  for (let i = 0; i < 10; i++) await tick();
};
const wait = (ms: number) =>
  act(() => new Promise((done) => setTimeout(done, ms)));

const STATE: SandboxState = {
  path: '/',
  theme: 'light',
  palette: 'light',
  title: 'Notes',
  computer: { id: 'ada', name: 'Ada-MacBook' },
};

let host: HTMLDivElement;
let root: Root;
let scope: Scope.Closeable;
let moved: Array<{ readonly path: string; readonly replace: boolean }>;
let asked: Array<string>;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  scope = Effect.runSync(Scope.make());
  moved = [];
  asked = [];
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  await Effect.runPromise(Scope.close(scope, Exit.void));
});

const draw = async (database: string) => {
  const protocol = await Effect.runPromise(
    inTab(notesServer as unknown as AnyPluginServer, {
      database,
      table: (source) => Memory.bind(source).layer,
    }).pipe(Effect.orDie, Scope.provide(scope)),
  );
  const other = await Effect.runPromise(
    Effect.gen(function* () {
      const context = yield* Layer.build(protocol);
      return yield* RpcClient.make(NotesApi).pipe(
        Effect.provideContext(context),
      );
    }).pipe(Scope.provide(scope)),
  );
  const path = await Effect.runPromise(SubscriptionRef.make('/'));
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
        Toast: ({ text }) =>
          Effect.sync(() => void asked.push(`toast ${text}`)),
        Confirm: ({ title }) =>
          Effect.sync(() => {
            asked.push(`confirm ${title}`);
            return true;
          }),
        Copy: ({ text }) => Effect.sync(() => void asked.push(`copy ${text}`)),
        Open: () => Effect.void,
      }),
    ),
    api: protocol,
    account: null,
  };
  await act(async () =>
    root.render(
      <HostProvider page={notesPage} wires={wires}>
        <notesPage.Page />
      </HostProvider>,
    ),
  );
  await settle();
  return { other };
};

const button = (name: string) =>
  [...host.querySelectorAll('button')].find(
    (each) =>
      each.textContent?.trim() === name ||
      each.getAttribute('aria-label') === name,
  )!;

const listed = (title: string) =>
  [...host.querySelectorAll<HTMLButtonElement>('li button')].find(
    (each) => each.querySelector('.text-label')?.textContent === title,
  )!;

const field = (label: string) =>
  host.querySelector<HTMLInputElement | HTMLTextAreaElement>(
    `[aria-label="${label}"]`,
  )!;

const type = async (
  input: HTMLInputElement | HTMLTextAreaElement,
  text: string,
) => {
  const setter = Object.getOwnPropertyDescriptor(
    Object.getPrototypeOf(input),
    'value',
  )!.set!;
  await act(async () => {
    setter.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

const click = async (target: HTMLElement) => {
  await act(async () => target.click());
  await settle();
};

describe('the notes page in a Sandbox', () => {
  it('writes the first note, saves it as it is typed, and lists it', async () => {
    await draw('notes-view-write');
    expect(host.textContent).toContain('No notes yet');
    await click(button('Write the first note'));
    expect(moved.at(-1)?.path).toMatch(/^\/n\/.+/);
    expect(moved.at(-1)?.replace).toBe(false);
    await type(field('Title'), 'Groceries');
    await type(field('Note'), '- milk');
    expect(field('Title').value).toBe('Groceries');
    expect(host.textContent).toContain('Saved');
    await wait(700);
    await settle();
    expect(host.textContent).toContain('Saved');
    await click(button('Back to notes'));
    expect(moved.at(-1)).toEqual({ path: '/', replace: false });
    expect(host.querySelector('h1')?.textContent).toBe('Notes');
    expect(host.textContent).toContain('Groceries');
    expect(host.textContent).toContain('milk');
  });

  it('searches the notes and opens one', async () => {
    const { other } = await draw('notes-view-search');
    await Effect.runPromise(other.Create({ title: 'Groceries' }));
    await Effect.runPromise(other.Create({ title: 'Plan' }));
    await settle();
    await type(
      host.querySelector<HTMLInputElement>('input[type="search"]')!,
      'gro',
    );
    expect(host.textContent).toContain('Groceries');
    expect(host.textContent).not.toContain('Plan');
    await type(
      host.querySelector<HTMLInputElement>('input[type="search"]')!,
      'nothing',
    );
    expect(host.textContent).toContain('No note has “nothing”.');
    await type(
      host.querySelector<HTMLInputElement>('input[type="search"]')!,
      '',
    );
    await click(listed('Plan'));
    expect(field('Title').value).toBe('Plan');
  });

  it('copies a note, then deletes it after the App’s dialog', async () => {
    const { other } = await draw('notes-view-delete');
    const made = await Effect.runPromise(other.Create({ title: 'Old plan' }));
    await settle();
    await click(listed('Old plan'));
    expect(moved.at(-1)?.path).toBe(`/n/${made.id}`);
    await click(button('Copy'));
    await click(button('Delete'));
    expect(asked).toEqual([
      'copy ',
      'toast Copied the note',
      'confirm Delete “Old plan”?',
    ]);
    expect(moved.at(-1)?.path).toBe('/');
    expect(host.textContent).toContain('No notes yet');
  });

  it('offers to keep its own text when another device saved first', async () => {
    const { other } = await draw('notes-view-changed');
    const made = await Effect.runPromise(other.Create({ title: 'Plan' }));
    await settle();
    await click(listed('Plan'));
    await type(field('Note'), 'mine');
    await Effect.runPromise(
      other.Save({ id: made.id, title: 'Plan', body: 'theirs', version: 1 }),
    );
    await wait(700);
    await settle();
    expect(host.textContent).toContain(
      'This note changed on another device while you wrote.',
    );
    expect(host.textContent).toContain('Not saved');
    await click(button('Keep mine'));
    await wait(700);
    await settle();
    expect(host.textContent).toContain('Saved');
    expect(host.textContent).not.toContain('changed on another device');
    expect(field('Note').value).toBe('mine');
  });
});
