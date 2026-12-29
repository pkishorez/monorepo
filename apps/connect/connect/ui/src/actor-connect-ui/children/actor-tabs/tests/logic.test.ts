import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Tabs } from '../index.ts';
import { backKey, placeAbove, shownThing } from '../shared/index.ts';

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
};

const todos = { _tag: 'OpenApp', app: 'todos', thing: null } as const;
const notes = { _tag: 'OpenApp', app: 'notes', thing: null } as const;

const chat = {
  _tag: 'Assistant',
  computerId: 'ada-mini',
  chatId: 'a-chat',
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
    const s = Story.start(Tabs, { props });
    s.send({ _tag: 'Went', to: todos });
    s.send({ _tag: 'AppGone', app: 'todos' });
    expect(s.model.at).toEqual({ _tag: 'Computers' });
    expect(s.model.opened).toEqual([]);
  });

  it('stays on its tab when an App behind it is gone', () => {
    const s = Story.start(Tabs, { props });
    s.send({ _tag: 'Went', to: todos }).send({ _tag: 'Went', to: notes });
    s.send({ _tag: 'AppGone', app: 'todos' });
    expect(s.model.at).toEqual(notes);
    expect(s.model.opened).toEqual(['notes']);
  });

  it('goes back from an agent to its Computer, and from there to Computers', () => {
    const page = { _tag: 'Computer', computerId: 'ada-mini' } as const;
    expect(placeAbove({ ...page, agent: 'claude' }, chat)).toEqual({
      ...page,
      agent: null,
    });
    expect(placeAbove({ ...page, agent: null }, chat)).toEqual({
      _tag: 'Computers',
    });
    expect(placeAbove(todos, chat)).toEqual({ _tag: 'Computers' });
  });

  it('goes back from a chat to the chats of its Computer, and from there to Computers', () => {
    expect(placeAbove(chat, chat)).toEqual({ ...chat, chatId: null });
    expect(placeAbove({ ...chat, chatId: null }, chat)).toEqual({
      _tag: 'Computers',
    });
  });

  it('goes back from a thing to the chat that showed it, however it is left', () => {
    expect(placeAbove(milk, chat)).toEqual(chat);
    const s = Story.start(Tabs, { props });
    s.send({ _tag: 'Went', to: chat }).send({ _tag: 'Went', to: milk });
    s.send({ _tag: 'ThingLeft' });
    expect(s.model.at).toEqual(chat);
  });

  it('takes Back once for an App, whether or not it shows a thing', () => {
    expect(backKey(milk)).toBe(backKey(todos));
    expect(backKey(milk)).not.toBe(backKey(notes));
  });

  it('tells a thing only to its own App', () => {
    expect(shownThing({ at: milk }, { id: 'todos' })).toEqual(milk.thing);
    expect(shownThing({ at: milk }, { id: 'notes' })).toBeNull();
    expect(shownThing({ at: chat }, { id: 'todos' })).toBeNull();
  });

  it('stays in an App opened from its tab when something in it is closed', () => {
    const s = Story.start(Tabs, { props });
    s.send({ _tag: 'Went', to: chat }).send({ _tag: 'Went', to: milk });
    s.send({ _tag: 'Went', to: todos }).send({ _tag: 'ThingLeft' });
    expect(s.model.at).toEqual(todos);
  });

  it('remembers where the Assistant was while something else is on the screen', () => {
    const s = Story.start(Tabs, { props });
    s.send({ _tag: 'Went', to: chat }).send({ _tag: 'Went', to: todos });
    expect(s.model.at).toEqual(todos);
    expect(s.model.assistant).toEqual(chat);
  });

  it('closes a chat that is gone, and leaves the User where they are', () => {
    const s = Story.start(Tabs, { props });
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

  it('says why it did not update, until it is asked again', () => {
    const s = Story.start(Tabs, { props });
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
    const s = Story.start(Tabs, { props });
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
        { props },
        { invariant: updatesOnlyWhenAsked, runs: 100 },
      ),
    ));

  it('updates only when asked, in Stories of 3 steps, as what it opens grows without end', () => {
    Story.explore(
      Tabs,
      { props },
      { invariant: updatesOnlyWhenAsked, depth: 3 },
    );
  });
});
