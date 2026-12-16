import { Effect, Layer, Scope, Stream } from 'effect';
import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import {
  type AnyCard,
  Card,
  PageShell,
  Plugin,
  type Session,
  Transports,
} from '../ui.ts';
import { fakeAgent, fakeHost } from '@kestack/connect-plugin-ui/testing';
import { BooksPlugin, markRead, removeBook, watchBooks } from './books.ts';
import { freshPool } from './pool.ts';
import './media.ts';

vi.mock('../../../ui/src/store/tree/pool.ts', async () => ({
  poolHere: (await import('./pool.ts')).pool,
}));

const Books = Plugin.collection('books', {
  plugin: BooksPlugin,
  from: watchBooks,
});

const Shelf = Actor.define('ChatShelf', {}).build({});

const ADA: Session = {
  account: 'ada',
  computers: [
    { id: 'mac', name: 'Ada-MacBook', online: true, version: '1.0.0' },
  ],
  ui: '1.0.0',
};

const text = () => document.body.textContent ?? '';

const shows = (expected: string) =>
  vi.waitFor(() => expect(text()).toContain(expected), { timeout: 5_000 });

const button = (name: string) =>
  vi.waitFor(() => {
    const found = [...document.querySelectorAll('button')].find(
      (each) =>
        each.getAttribute('aria-label') === name ||
        each.textContent?.trim() === name,
    );
    if (found === undefined) throw new Error(`No button ${name}: ${text()}`);
    return found;
  });

const say = async (words: string) => {
  const { found, send } = await vi.waitFor(() => {
    const found = document.querySelector<HTMLTextAreaElement>(
      'textarea[name=text]',
    );
    if (found === null) throw new Error('No composer');
    const send = found.form!.querySelector<HTMLButtonElement>(
      'button[aria-label="Send message"]:enabled',
    );
    if (send === null) throw new Error('Send is disabled');
    return { found, send };
  });
  found.value = words;
  send.click();
};

const mounted = (cards: ReadonlyArray<AnyCard>, ran: Array<unknown>) => {
  const scope = Effect.runSync(Scope.make());
  const agent = Effect.runSync(
    fakeAgent({
      definition: BooksPlugin,
      computers: Effect.succeed([
        { id: 'mac', name: 'Ada-MacBook', online: true },
      ]),
      run: (computer, action, input) =>
        Effect.sync(() => void ran.push({ computer, action, input })),
      pace: 0,
    }).pipe(Scope.provide(scope)),
  );
  const page = Plugin.ui(
    BooksPlugin,
    View.make(Shelf, () => <PageShell>A shelf</PageShell>),
    { shows: 'one', collections: [Books], cards },
  );
  const root = document.createElement('div');
  document.body.append(root);
  return page.mount(root, {
    transport: Transports.fake({
      session: Stream.concat(Stream.make(ADA), Stream.never),
      protocol: () => Layer.empty as never,
    }),
    host: fakeHost({ agent, storage: 'persistent' }).layer,
  });
};

beforeEach(() => {
  freshPool();
  history.replaceState(null, '', '/');
});

afterEach(() => {
  document.body.replaceChildren();
});

describe('the chat on every page', () => {
  it(
    'opens from the round button, and asks before a warning change runs',
    { timeout: 20_000 },
    async () => {
      const ran: Array<unknown> = [];
      const unmount = mounted([], ran);
      await shows('A shelf');
      (await button('Chat about Books')).click();
      await shows('Ada-MacBook·Claude · claude-sonnet-4-5');
      await say('What can you do?');
      await shows('Needs your OK');
      await shows('Bookada');
      (await button('Approve')).click();
      await vi.waitFor(() =>
        expect(ran).toEqual([
          { computer: 'mac', action: 'mark_read', input: { id: 'ada' } },
        ]),
      );
      await shows('Approved');
      unmount();
    },
  );

  it(
    'draws the Plugin’s Card, with what it loaded, and names a danger change on its button',
    { timeout: 20_000 },
    async () => {
      const ran: Array<unknown> = [];
      const unmount = mounted(
        [
          Card.for(markRead, {
            load: ({ id }) => Effect.succeed(`Dune (${id})`),
            render: ({ data }) => <p>Marks {data} read</p>,
          }),
          Card.for(removeBook, {
            render: ({ input }) => <p>Removes {input.id} for good</p>,
          }),
        ],
        ran,
      );
      (await button('Chat about Books')).click();
      await say('Hello');
      await shows('Marks Dune (ada) read');
      (await button('Decline')).click();
      await shows('Declined');
      await shows('Okay, I’ll leave it as it is.');
      await say('Anything else?');
      await shows('Removes Example id for good');
      expect(await button('Remove book')).toBeDefined();
      expect(ran).toEqual([]);
      unmount();
    },
  );
  it(
    'falls back to the fields, with a note, when a Card cannot load',
    { timeout: 20_000 },
    async () => {
      const unmount = mounted(
        [
          Card.for(markRead, {
            load: (): Effect.Effect<string, string> =>
              Effect.fail('the shelf is locked'),
            render: () => <p>Never drawn</p>,
          }),
        ],
        [],
      );
      (await button('Chat about Books')).click();
      await say('Hello');
      await shows('Bookada');
      await shows('Couldn’t load more about it: the shelf is locked');
      expect(text()).not.toContain('Never drawn');
      unmount();
    },
  );

  it(
    'opens the Chat a link names, and takes the link off the address',
    { timeout: 20_000 },
    async () => {
      history.replaceState(null, '', '/?chat=mac:chat-9');
      const unmount = mounted([], []);
      await shows('No chat chat-9 on mac');
      expect(location.search).toBe('');
      expect(
        document.querySelector(
          '[aria-modal="true"][aria-label="Chat about Books"]',
        ),
      ).not.toBeNull();
      unmount();
    },
  );
});
