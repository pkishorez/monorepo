import { Effect } from 'effect';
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
  connections: { connectServer: 'connect-1', computers: {} },
  at: { _tag: 'Computers' },
} as const;

const start = () => Story.start(Computers, { props });

interface Seen {
  readonly state: { readonly _tag: string };
  readonly running: ReadonlyArray<{ readonly name: string }>;
}

const doesOneThing = ({ state, running }: Seen) => {
  const names = running.map(({ name }) => name);
  return (
    names.includes('reload') === (state._tag === 'Reloading') &&
    names.includes('update') === (state._tag === 'Updating')
  );
};

describe('Computers', () => {
  it('is reloading from the ask until Cloud has answered', () => {
    const s = start();
    s.send({ _tag: 'ReloadAsked' }).expectRunning('reload');
    expect(s.state).toEqual({ _tag: 'Reloading' });
    s.resolve('reload', { _tag: 'Reloaded' });
    expect(s.state).toEqual({ _tag: 'Still' });
  });

  it('forgets what it said of the last change when it reloads', () => {
    const s = start();
    s.send({ _tag: 'ChangeRefused', why: 'No answer' });
    s.send({ _tag: 'ReloadAsked' });
    expect(s.model.refused).toBeNull();
  });

  it('is updating from the ask until Cloud has moved to the new release', () => {
    const s = start();
    s.send({ _tag: 'UpdateAsked' }).expectRunning('update');
    s.resolve('update', { _tag: 'Updated' });
    expect(s.state).toEqual({ _tag: 'Still' });
    expect(s.model.notUpdated).toBeNull();
  });

  it('updates when asked while it is reloading', () => {
    const s = start();
    s.send({ _tag: 'ReloadAsked' }).send({ _tag: 'UpdateAsked' });
    s.expectRunning('update');
    expect(s.state).toEqual({ _tag: 'Updating' });
  });

  it('says why it did not update, until it is asked again', () => {
    const s = start();
    s.send({ _tag: 'UpdateAsked' });
    s.resolve('update', { _tag: 'NotUpdated', why: 'No answer' });
    expect(s.state).toEqual({ _tag: 'Still' });
    expect(s.model.notUpdated).toBe('No answer');
    s.send({ _tag: 'UpdateAsked' });
    expect(s.model.notUpdated).toBeNull();
  });

  it('asks the page it opened in to change the accounts', () => {
    start()
      .send({ _tag: 'AccountAsked', ask: { _tag: 'SignOut' } })
      .expectRunning('changeAccounts');
  });

  it('reloads or updates only when asked, in random Stories', () =>
    Effect.runPromise(
      Story.check(Computers, { props }, { invariant: doesOneThing, runs: 100 }),
    ));

  it('reloads or updates only when asked, in Stories of 3 steps, as what it keeps running grows without end', () => {
    Story.explore(Computers, { props }, { invariant: doesOneThing, depth: 3 });
  });
});
