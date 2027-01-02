import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Tabs } from '../index.ts';
import {
  addressOf,
  placeAbove,
  placeAt,
  shownThing,
  trailTo,
} from '../shared/index.ts';
import type { Place } from '../shared/index.ts';

const ada = {
  id: 'ada',
  email: 'ada@kestack.test',
  name: 'Ada',
  image: null,
};

const props = {
  account: ada,
  accounts: [ada],
  switchingTo: null,
  accountProblem: null,
  connections: { connectServer: 'connect-1', computers: {} },
  downloads: [],
  hasMicrophone: true,
};

const HOME = { address: '/' };

const todos = { _tag: 'OpenApp', app: 'todos', thing: null } as const;
const notes = { _tag: 'OpenApp', app: 'notes', thing: null } as const;

const chat = {
  _tag: 'Assistant',
  computerId: 'ada-mini',
  chatId: 'a-chat',
  drawer: null,
} as const;

const milk = {
  ...todos,
  thing: { collection: 'Todos', id: 'milk', computerId: 'ada-mini' },
} as const;

const updatesOnlyWhenAsked = ({
  state,
  running,
}: {
  readonly state: { readonly _tag: string };
  readonly running: ReadonlyArray<{ readonly name: string }>;
}) =>
  running.some(({ name }) => name === 'update') === (state._tag === 'Updating');

describe('Tabs', () => {
  it('goes back to Computers when the App on the screen is gone', () => {
    const s = Story.start(Tabs, { input: HOME, props });
    s.send({ _tag: 'Went', to: todos });
    s.send({ _tag: 'AppGone', app: 'todos' });
    expect(s.model.at).toEqual({ _tag: 'Computers' });
    expect(s.model.opened).toEqual([]);
  });

  it('drops a refused change that is discarded, but not one that is being read or tried again', () => {
    const s = Story.start(Tabs, { input: HOME, props });
    const ran = (verb: string) =>
      s.running.filter(({ name }) => name.endsWith(`.${verb}`)).length;
    const open = { _tag: 'WhyOpened', changeId: 'one', name: 'Milk' } as const;
    s.send(open).send({ _tag: 'RefusalGone', changeId: 'one' });
    expect(ran('dismiss')).toBe(0);
    s.send({ _tag: 'TryAgainAsked' }).send({ _tag: 'DiscardAsked' });
    expect([ran('retry'), ran('dismiss')]).toEqual([1, 0]);
    s.send(open).send({ _tag: 'DiscardAsked' });
    expect(s.model.whyOpen).toBeNull();
    expect(ran('dismiss')).toBe(1);
  });

  it('stays on its tab when an App behind it is gone', () => {
    const s = Story.start(Tabs, { input: HOME, props });
    s.send({ _tag: 'Went', to: todos }).send({ _tag: 'Went', to: notes });
    s.send({ _tag: 'AppGone', app: 'todos' });
    expect(s.model.at).toEqual(notes);
    expect(s.model.opened).toEqual(['notes']);
  });

  it('keeps what is written in a chat once opened, for when a removed chat comes back', () => {
    const s = Story.start(Tabs, { input: HOME, props });
    const opened = { computerId: 'ada-mini', chatId: 'a-chat' };
    s.send({ _tag: 'Went', to: chat }).send({ _tag: 'Went', to: todos });
    s.send({ _tag: 'Went', to: chat });
    expect(s.model.chats).toEqual([opened]);
    s.send({ _tag: 'ChatGone', chatId: 'a-chat' });
    expect(s.model.chats).toEqual([opened]);
    expect(s.model.at).toEqual({ ...chat, chatId: null });
  });

  it('knows what is being sent until that, and nothing else, is settled', () => {
    const s = Story.start(Tabs, { input: HOME, props });
    const sending = {
      chatId: 'a-chat',
      promptId: 'first',
    } as const;
    s.send({ _tag: 'Sending', ...sending });
    s.send({ _tag: 'Settled', promptId: 'second' });
    expect(s.model.sending).toEqual(sending);
    s.send({ _tag: 'Settled', promptId: 'first' });
    expect(s.model.sending).toBeNull();
  });

  it('goes back from an agent or an App’s settings to its Computer, and from there to Computers', () => {
    const computerId = 'ada-mini';
    const page = { _tag: 'Computer', computerId } as const;
    expect(placeAbove({ _tag: 'Agent', computerId, agent: 'claude' })).toEqual(
      page,
    );
    expect(
      placeAbove({ _tag: 'AppSettings', computerId, app: 'todos' }),
    ).toEqual(page);
    expect(placeAbove(page)).toEqual({
      _tag: 'Computers',
    });
    expect(placeAbove(todos)).toEqual({ _tag: 'Computers' });
  });

  it('goes back from a chat to the chats of its Computer, and from there to Computers', () => {
    expect(placeAbove({ ...chat, drawer: 'Model' })).toEqual(chat);
    expect(placeAbove({ ...chat, drawer: 'Apps' })).toEqual({
      ...chat,
      drawer: 'Model',
    });
    expect(placeAbove(chat)).toEqual({ ...chat, chatId: null });
    expect(placeAbove({ ...chat, chatId: null })).toEqual({
      _tag: 'Computers',
    });
  });

  it('goes back from an archived chat to the archive, and from there to the chats', () => {
    const archive = { ...chat, chatId: null, inArchive: true } as const;
    expect(placeAbove({ ...chat, inArchive: true })).toEqual(archive);
    expect(placeAbove(archive)).toEqual({ ...chat, chatId: null });
    const s = Story.start(Tabs, { input: HOME, props });
    s.send({ _tag: 'Went', to: { ...chat, inArchive: true } });
    s.send({ _tag: 'ChatGone', chatId: 'a-chat' });
    expect(s.model.at).toEqual(archive);
  });

  it('is in the App itself once a card opened it, and stays there when the thing is closed', () => {
    expect(placeAbove(milk)).toEqual(todos);
    const s = Story.start(Tabs, { input: HOME, props });
    s.send({ _tag: 'Went', to: chat }).send({ _tag: 'Went', to: milk });
    s.send({ _tag: 'ThingShown', app: 'todos', thing: null });
    expect(s.model.at).toEqual(todos);
    expect(s.model.assistant).toEqual(chat);
  });

  it('is where an App says it is, and only while that App is on the screen', () => {
    const s = Story.start(Tabs, { input: HOME, props });
    const shows = {
      _tag: 'ThingShown',
      app: 'todos',
      thing: milk.thing,
    } as const;
    s.send({ _tag: 'Went', to: todos }).send(shows);
    expect(s.model.at).toEqual(milk);
    s.send({ _tag: 'Went', to: notes }).send(shows);
    expect(s.model.at).toEqual(notes);
  });

  it('gives every place an address of its own, and reads it back', () => {
    const all: ReadonlyArray<[Place, string]> = [
      [{ _tag: 'Computers' }, '/'],
      [{ _tag: 'Settings' }, '/settings'],
      [{ _tag: 'Computer', computerId: 'ada-mini' }, '/computers/ada-mini'],
      [
        { _tag: 'Agent', computerId: 'ada-mini', agent: 'my claude/2' },
        '/computers/ada-mini/agents/my%20claude%2F2',
      ],
      [
        { _tag: 'Models', computerId: 'ada-mini', agent: null },
        '/computers/ada-mini/models',
      ],
      [
        { _tag: 'Models', computerId: 'ada-mini', agent: 'claude' },
        '/computers/ada-mini/agents/claude/models',
      ],
      [
        { _tag: 'AppSettings', computerId: 'ada-mini', app: 'todos' },
        '/computers/ada-mini/apps/todos',
      ],
      [
        {
          _tag: 'Assistant',
          computerId: null,
          chatId: null,
          drawer: null,
        },
        '/assistant',
      ],
      [{ ...chat, chatId: null }, '/assistant/ada-mini'],
      [chat, '/assistant/ada-mini/chats/a-chat'],
      [
        { ...chat, chatId: null, inArchive: true },
        '/assistant/ada-mini/archived',
      ],
      [{ ...chat, inArchive: true }, '/assistant/ada-mini/archived/a-chat'],
      [
        { ...chat, inArchive: true, agents: ['one', 'two'] },
        '/assistant/ada-mini/archived/a-chat/agents/one~two',
      ],
      [{ ...chat, drawer: 'Model' }, '/assistant/ada-mini/chats/a-chat/uses'],
      [
        { ...chat, drawer: 'Apps' },
        '/assistant/ada-mini/chats/a-chat/uses/apps',
      ],
      [
        { ...chat, chatId: null, drawer: 'Apps' },
        '/assistant/ada-mini/chats/uses/apps',
      ],
      [
        { ...chat, chatId: null, drawer: 'Model' },
        '/assistant/ada-mini/chats/uses',
      ],
      [
        { ...chat, agents: ['an-agent', 'one-it-asked'] },
        '/assistant/ada-mini/chats/a-chat/agents/an-agent~one-it-asked',
      ],
      [todos, '/apps/todos'],
      [milk, '/apps/todos/ada-mini/Todos/milk'],
    ];
    for (const [place, address] of all) {
      expect(addressOf(place)).toBe(address);
      expect(placeAt(address)).toEqual(place);
    }
  });

  it('is on the Computers page for an address that names nothing', () => {
    for (const address of ['/nowhere', '/assistant/ada-mini/pictures', '/apps'])
      expect(placeAt(address)).toEqual({ _tag: 'Computers' });
  });

  it('has everything above a place on the way to it', () => {
    expect(trailTo(milk)).toEqual([
      '/',
      '/apps/todos',
      '/apps/todos/ada-mini/Todos/milk',
    ]);
    expect(trailTo(chat)).toEqual([
      '/',
      '/assistant/ada-mini',
      '/assistant/ada-mini/chats/a-chat',
    ]);
    expect(trailTo({ ...chat, agents: ['a', 'b'] }).slice(-3)).toEqual([
      '/assistant/ada-mini/chats/a-chat',
      '/assistant/ada-mini/chats/a-chat/agents/a',
      '/assistant/ada-mini/chats/a-chat/agents/a~b',
    ]);
  });

  it('opens where its address says', () => {
    const opensAt = (address: string) =>
      Story.start(Tabs, { input: { address }, props }).model;
    expect(opensAt('/apps/todos/ada-mini/Todos/milk')).toMatchObject({
      at: milk,
      opened: ['todos'],
    });
    expect(opensAt('/assistant/ada-mini/chats/a-chat')).toMatchObject({
      at: chat,
      assistant: chat,
    });
  });

  it('tells a thing only to its own App', () => {
    expect(shownThing({ at: milk }, { id: 'todos' })).toEqual(milk.thing);
    expect(shownThing({ at: milk }, { id: 'notes' })).toBeNull();
    expect(shownThing({ at: chat }, { id: 'todos' })).toBeNull();
  });

  it('remembers where the Assistant was while something else is on the screen', () => {
    const s = Story.start(Tabs, { input: HOME, props });
    s.send({ _tag: 'Went', to: chat }).send({ _tag: 'Went', to: todos });
    expect(s.model.at).toEqual(todos);
    expect(s.model.assistant).toEqual(chat);
  });

  it('closes a chat that is gone, and leaves the User where they are', () => {
    const s = Story.start(Tabs, { input: HOME, props });
    s.send({ _tag: 'Went', to: chat });
    s.send({ _tag: 'ChatGone', chatId: 'another' });
    expect(s.model.at).toEqual(chat);
    s.send({ _tag: 'ChatGone', chatId: 'a-chat' });
    expect(s.model.at).toEqual({ ...chat, chatId: null });
    s.send({ _tag: 'Went', to: chat }).send({ _tag: 'Went', to: todos });
    s.send({ _tag: 'ChatGone', chatId: 'a-chat' });
    expect(s.model.at).toEqual(todos);
    expect(s.model.assistant).toEqual({ ...chat, chatId: null });
  });

  it('brings a chat just closed back, until something else is done', () => {
    const s = Story.start(Tabs, { input: HOME, props });
    const chats = { _tag: 'Went', to: { ...chat, chatId: null } } as const;
    const closed = () => s.send({ _tag: 'Went', to: chat }).send(chats);
    closed();
    expect(s.model.justClosed).toBe('a-chat');
    s.resolve('leaveJustClosed', 'a-chat', { _tag: 'JustClosedLeft' });
    expect(s.model.justClosed).toBeNull();
    closed().send({ _tag: 'Went', to: todos });
    expect(s.model.justClosed).toBeNull();
    closed().send({ _tag: 'ChatGone', chatId: 'a-chat' });
    expect(s.model.justClosed).toBeNull();
    closed().send({ _tag: 'Went', to: { ...chat, computerId: 'ada-macbook' } });
    expect(s.model.justClosed).toBeNull();
  });

  it('says why it did not update, until it is asked again', () => {
    const s = Story.start(Tabs, { input: HOME, props });
    s.send({ _tag: 'UpdateAsked', which: 'todos' });
    s.resolve('update', 'todos', {
      _tag: 'NotUpdated',
      which: 'todos',
      why: 'No answer',
    });
    expect(s.state).toEqual({ _tag: 'Still' });
    expect(s.model.notUpdated).toEqual({ which: 'todos', why: 'No answer' });
    s.send({ _tag: 'UpdateAsked', which: 'todos' });
    expect(s.model.notUpdated).toBeNull();
    s.resolve('update', 'todos', { _tag: 'Updated', which: 'todos' });
    expect(s.state).toEqual({ _tag: 'Still' });
  });

  it('updates two at once, each on its own', () => {
    const s = Story.start(Tabs, { input: HOME, props });
    s.send({ _tag: 'UpdateAsked', which: 'todos' });
    s.send({ _tag: 'UpdateAsked', which: 'Connect' });
    s.send({ _tag: 'UpdateAsked', which: 'todos' });
    s.resolve('update', 'todos', { _tag: 'Updated', which: 'todos' });
    expect(s.state).toEqual({
      _tag: 'Updating',
      started: [{ which: 'Connect', restarts: [] }],
    });
    s.resolve('update', 'Connect', { _tag: 'Updated', which: 'Connect' });
    expect(s.state).toEqual({ _tag: 'Still' });
  });

  it('updates only when asked, in random Stories', () =>
    Effect.runPromise(
      Story.check(
        Tabs,
        { input: HOME, props },
        { invariant: updatesOnlyWhenAsked, runs: 100 },
      ),
    ));

  it('updates only when asked, in Stories of 3 steps, as what it opens grows without end', () => {
    Story.explore(
      Tabs,
      { input: HOME, props },
      { invariant: updatesOnlyWhenAsked, depth: 3 },
    );
  });
});
