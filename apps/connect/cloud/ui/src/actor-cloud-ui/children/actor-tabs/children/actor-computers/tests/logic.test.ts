import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Computers } from '../index.ts';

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
  at: { _tag: 'Computers' },
} as const;

describe('Computers', () => {
  it('is reloading from the ask until Cloud has answered', () => {
    const s = Story.start(Computers, { props });
    s.send({ _tag: 'ReloadAsked' }).expectRunning('reload');
    expect(s.state).toEqual({ _tag: 'Reloading' });
    s.resolve('reload', { _tag: 'Reloaded' });
    expect(s.state).toEqual({ _tag: 'Still' });
  });

  it('forgets what it said of the last change when it reloads', () => {
    const s = Story.start(Computers, { props });
    s.send({ _tag: 'ChangeRefused', why: 'No answer' });
    s.send({ _tag: 'ReloadAsked' });
    expect(s.model.refused).toBeNull();
  });
});
