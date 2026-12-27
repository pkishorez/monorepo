import { Effect } from 'effect';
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
  accountProblem: null,
  connections: { connectServer: 'connect-1', computers: {} },
  downloads: [],
};

const todos = { _tag: 'OpenApp', app: 'todos' } as const;
const notes = { _tag: 'OpenApp', app: 'notes' } as const;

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

  it('says why it did not update, until it is asked again', () => {
    const s = Story.start(Tabs, { props });
    s.send({ _tag: 'UpdateAsked' });
    s.resolve('update', { _tag: 'NotUpdated', why: 'No answer' });
    expect(s.state).toEqual({ _tag: 'Still' });
    expect(s.model.notUpdated).toBe('No answer');
    s.send({ _tag: 'UpdateAsked' });
    expect(s.model.notUpdated).toBeNull();
    s.resolve('update', { _tag: 'Updated' });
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
