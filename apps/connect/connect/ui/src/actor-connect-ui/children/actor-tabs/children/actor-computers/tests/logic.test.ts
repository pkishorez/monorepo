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
  accountProblem: null,
  connections: { connectServer: 'connect-1', computers: {} },
  at: { _tag: 'Computers' },
  updates: [],
} as const;

const start = () => Story.start(Computers, { props });

interface Seen {
  readonly state: { readonly _tag: string };
  readonly running: ReadonlyArray<{ readonly name: string }>;
}

const reloadsOnlyWhenAsked = ({ state, running }: Seen) => {
  const names = running.map(({ name }) => name);
  return names.includes('reload') === (state._tag === 'Reloading');
};

describe('Computers', () => {
  it('forgets what it said of the last change when it reloads', () => {
    const s = start();
    s.send({ _tag: 'ChangeRefused', why: 'No answer' });
    s.send({ _tag: 'ReloadAsked' });
    expect(s.model.refused).toBeNull();
  });

  it('says which App it removed, until something else is done', () => {
    const s = start();
    s.send({ _tag: 'AppRemoved', computerId: 'ada-macbook', app: 'todos' });
    expect(s.model.removed).toEqual({
      computerId: 'ada-macbook',
      id: 'todos',
      name: 'todos',
      local: null,
    });
    s.send({ _tag: 'ChangeKept', computerId: 'ada-macbook' });
    expect(s.model.removed?.name).toBe('todos');
    s.send({ _tag: 'AppAdded', computerId: 'ada-macbook', app: 'todos' });
    expect(s.model.removed).toBeNull();
  });

  it('leaves the settings of the App it removed, and says so on the page it leads to', () => {
    const computerId = 'ada-macbook';
    const s = Story.start(Computers, {
      props: {
        ...props,
        at: { _tag: 'AppSettings', computerId, app: 'todos' },
      },
    });
    s.send({ _tag: 'AppRemoved', computerId, app: 'todos' });
    const to = { _tag: 'Computer', computerId } as const;
    s.emitted({ _tag: 'Went', to });
    expect(s.model.saidAt).toEqual(to);
  });

  it('offers no Undo of a removal that was refused', () => {
    const s = start();
    s.send({ _tag: 'AppRemoved', computerId: 'ada-macbook', app: 'todos' });
    s.send({ _tag: 'ChangeRefused', why: 'No answer' });
    expect(s.model.removed).toBeNull();
    expect(s.model.refused).toBe('No answer');
  });

  it('says why an App was not added on the page it leads back to', () => {
    const s = Story.start(Computers, {
      props: { ...props, at: { _tag: 'OpenApp', app: 'todos', thing: null } },
    });
    s.send({ _tag: 'ChangeRefused', why: 'No answer' });
    expect(s.model.saidAt).toEqual({ _tag: 'Computers' });
  });

  it('asks Cloud again and again only while a Computer is awaited', () => {
    const s = start();
    const isLooking = () => s.running.some(({ name }) => name === 'look');
    expect(isLooking()).toBe(false);
    s.send({ _tag: 'BringAsked' });
    expect(isLooking()).toBe(true);
    s.send({ _tag: 'BringClosed' });
    expect(isLooking()).toBe(false);
  });

  it('reloads only when asked, in random Stories', () =>
    Effect.runPromise(
      Story.check(
        Computers,
        { props },
        { invariant: reloadsOnlyWhenAsked, runs: 100 },
      ),
    ));

  it('reloads only when asked, in Stories of 3 steps, as what it keeps running grows without end', () => {
    Story.explore(
      Computers,
      { props },
      { invariant: reloadsOnlyWhenAsked, depth: 3 },
    );
  });
});
