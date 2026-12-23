import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Tabs } from '../index.ts';

const props = {
  account: { id: 'ada', email: 'ada@kestack.test', name: 'Ada' },
  connections: {},
};

const todos = { _tag: 'OpenApp', app: 'todos' } as const;
const notes = { _tag: 'OpenApp', app: 'notes' } as const;

describe('Tabs', () => {
  it('goes back to Computers when the App on the screen is gone', () => {
    const s = Story.start(Tabs, { props });
    s.send({ _tag: 'Went', to: todos }).send({ _tag: 'ChoiceAsked' });
    s.send({ _tag: 'AppGone', app: 'todos' });
    expect(s.model).toEqual({
      at: { _tag: 'Computers' },
      opened: [],
      isChoosing: false,
    });
  });

  it('stays on its tab when an App behind it is gone', () => {
    const s = Story.start(Tabs, { props });
    s.send({ _tag: 'Went', to: todos }).send({ _tag: 'Went', to: notes });
    s.send({ _tag: 'AppGone', app: 'todos' });
    expect(s.model).toEqual({
      at: notes,
      opened: ['notes'],
      isChoosing: false,
    });
  });
});
