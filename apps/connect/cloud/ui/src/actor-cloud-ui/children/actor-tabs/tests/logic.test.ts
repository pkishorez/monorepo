import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Tabs } from '../index.ts';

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
  connections: {},
  downloads: [],
};

const todos = { _tag: 'OpenApp', app: 'todos' } as const;
const notes = { _tag: 'OpenApp', app: 'notes' } as const;

describe('Tabs', () => {
  it('goes back to Computers when the App on the screen is gone', () => {
    const s = Story.start(Tabs, { props });
    s.send({ _tag: 'Went', to: todos });
    s.send({ _tag: 'AppGone', app: 'todos' });
    expect(s.model).toEqual({ at: { _tag: 'Computers' }, opened: [] });
  });

  it('stays on its tab when an App behind it is gone', () => {
    const s = Story.start(Tabs, { props });
    s.send({ _tag: 'Went', to: todos }).send({ _tag: 'Went', to: notes });
    s.send({ _tag: 'AppGone', app: 'todos' });
    expect(s.model).toEqual({ at: notes, opened: ['notes'] });
  });

  it('keeps an App open behind its own page', () => {
    const s = Story.start(Tabs, { props });
    s.send({ _tag: 'Went', to: todos });
    s.send({ _tag: 'Went', to: { _tag: 'App', app: 'todos' } });
    expect(s.model.opened).toEqual(['todos']);
  });

  it('adds which Apps to clear to what is asked of the accounts', () => {
    const s = Story.start(Tabs, { props });
    s.send({ _tag: 'AccountAsked', ask: { _tag: 'SignOut' } });
    s.emitted({
      _tag: 'AccountAsked',
      ask: { _tag: 'SignOut' },
      apps: [],
    });
  });
});
