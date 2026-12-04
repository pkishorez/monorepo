import { Effect, Exit, Scope, Stream } from 'effect';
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
import boardServer from '../../../server/index.ts';
import boardPage from '../../page.tsx';

Object.assign(globalThis, { IS_REACT_ACT_ENVIRONMENT: true });

const STATE: SandboxState = {
  path: '/',
  theme: 'light',
  palette: 'light',
  title: 'Board',
  computer: { id: 'ada', name: 'Ada-MacBook' },
};

const tick = () => act(() => new Promise((done) => setTimeout(done, 0)));
const settle = async () => {
  for (let i = 0; i < 20; i++) await tick();
};

let host: HTMLDivElement;
let root: Root;
let scope: Scope.Closeable;
let asked: Array<{ readonly title: string; readonly confirm: string }>;
let toasts: Array<string>;

beforeEach(() => {
  host = document.createElement('div');
  document.body.append(host);
  root = createRoot(host);
  scope = Effect.runSync(Scope.make());
  asked = [];
  toasts = [];
});

afterEach(async () => {
  await act(async () => root.unmount());
  host.remove();
  await Effect.runPromise(Scope.close(scope, Exit.void));
});

const draw = async () => {
  const protocol = await Effect.runPromise(
    inTab(boardServer as unknown as AnyPluginServer, {
      database: 'board-view-test',
      table: (source) => Memory.bind(source).layer,
    }).pipe(Effect.orDie, Scope.provide(scope)),
  );
  const wires: HostWires = {
    host: inProcess(
      SandboxApi,
      SandboxApi.toLayer({
        Watch: () => Stream.concat(Stream.make(STATE), Stream.never),
        Navigate: () => Effect.void,
        Toast: ({ text }) => Effect.sync(() => void toasts.push(text)),
        Confirm: (question) =>
          Effect.sync(() => {
            asked.push(question);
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
      <HostProvider page={boardPage} wires={wires}>
        <boardPage.Page />
      </HostProvider>,
    ),
  );
  await settle();
};

const column = (title: string) =>
  [...host.querySelectorAll('section')].find(
    (each) => each.querySelector('h2')?.textContent === title,
  )!;

const titlesIn = (title: string) =>
  [...column(title).querySelectorAll('[data-card] > button')].map(
    (each) => each.textContent,
  );

const button = (label: string) =>
  host.querySelector<HTMLButtonElement>(`button[aria-label="${label}"]`)!;

const typed = async (input: HTMLInputElement, text: string) => {
  await act(async () => {
    const setter = Object.getOwnPropertyDescriptor(
      HTMLInputElement.prototype,
      'value',
    )!.set!;
    setter.call(input, text);
    input.dispatchEvent(new Event('input', { bubbles: true }));
  });
};

const entered = async (input: HTMLInputElement) => {
  await act(async () => {
    input.dispatchEvent(
      new KeyboardEvent('keydown', { key: 'Enter', bubbles: true }),
    );
  });
  await settle();
};

const add = async (to: string, title: string) => {
  const input = host.querySelector<HTMLInputElement>(
    `input[aria-label="Add a card to ${to}"]`,
  )!;
  await typed(input, title);
  await entered(input);
};

describe('the board page', () => {
  it('draws its three columns on the Computer it is on', async () => {
    await draw();
    expect(host.querySelector('h1')?.textContent).toBe('Board');
    expect(host.querySelector('header span')?.textContent).toBe(
      'on Ada-MacBook',
    );
    expect(
      [...host.querySelectorAll('h2')].map((each) => each.textContent),
    ).toEqual(['To do', 'Doing', 'Done']);
    expect(column('To do').textContent).toContain(
      'Nothing to do yet. Add a card below.',
    );
  });

  it('adds a card, moves it with its arrow, renames it, and deletes it once asked', async () => {
    await draw();
    await add('To do', '  Ship it ');
    expect(titlesIn('To do')).toEqual(['Ship it']);
    expect(column('To do').querySelector('header span')?.textContent).toBe('1');

    await act(async () => button('Move to Doing').click());
    await settle();
    expect(titlesIn('To do')).toEqual([]);
    expect(titlesIn('Doing')).toEqual(['Ship it']);

    await act(async () => button('Rename “Ship it”').click());
    await settle();
    const title = host.querySelector<HTMLInputElement>(
      'input[aria-label="Card title"]',
    )!;
    expect(title.value).toBe('Ship it');
    await typed(title, 'Shipped');
    await entered(title);
    expect(titlesIn('Doing')).toEqual(['Shipped']);

    await act(async () => button('Delete “Shipped”').click());
    await settle();
    expect(asked).toMatchObject([
      { title: 'Delete “Shipped”?', confirm: 'Delete card' },
    ]);
    expect(titlesIn('Doing')).toEqual([]);
    expect(toasts).toEqual([]);
  });
});
