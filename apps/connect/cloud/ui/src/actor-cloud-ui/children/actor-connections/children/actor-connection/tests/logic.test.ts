import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Connection } from '../index.ts';

const at = { address: 'https://ada.test', key: 'one' };
const seen = { apps: [], leftBehind: [] };

const start = () => Story.start(Connection, { props: at });

interface Seen {
  readonly state: { readonly _tag: string };
  readonly running: ReadonlyArray<{ readonly name: string }>;
}

const listensAlways = ({ state, running }: Seen) => {
  const names = running.map(({ name }) => name);
  return (
    names.includes('listen') &&
    (state._tag === 'Online' || !names.includes('tellToCheck'))
  );
};

const said = (link: 'Connecting' | 'Online' | 'Unreached') =>
  ({
    _tag: 'Said',
    connection: { link, seen: link === 'Online' ? seen : null },
  }) as const;

describe('Connection', () => {
  it('tells the Computer to check with Cloud each time it connects', () => {
    const s = start();
    s.send({ _tag: 'Heard', seen }).emitted(said('Online'));
    s.expectRunning('tellToCheck');
    s.send({ _tag: 'Lost' }).emitted(said('Unreached'));
    expect(s.state).toEqual({ _tag: 'Unreached' });
    s.send({ _tag: 'Heard', seen }).emitted(said('Online'));
    s.expectRunning('tellToCheck');
  });

  it('is connecting again when it dials a new address', () => {
    const s = start();
    s.send({ _tag: 'Heard', seen }).emitted(said('Online'));
    s.send({ _tag: 'Dialled' }).emitted(said('Connecting'));
    expect(s.state).toEqual({ _tag: 'Connecting' });
  });

  it('listens in every State, in random Stories', () =>
    Effect.runPromise(
      Story.check(
        Connection,
        { props: at },
        { invariant: listensAlways, runs: 200 },
      ),
    ));

  it('listens in every State, in every Story', () => {
    expect(
      Story.explore(
        Connection,
        { props: at },
        { invariant: listensAlways, depth: 8 },
      ).closed,
    ).toBe(true);
  });
});
