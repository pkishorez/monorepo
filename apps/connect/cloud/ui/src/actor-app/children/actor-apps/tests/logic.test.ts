import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Apps } from '../index.ts';
import { chosenWith } from '../shared/index.ts';

const MOVED =
  'The choice changed since it was read: read it again, then choose';

const manifest = {
  id: 'todos',
  name: 'Todos',
  icon: 'check',
  description: 'What to do',
  version: '1.0.0',
  needs: {},
  sha256: {},
};

const loaded = <A>(value: A) => ({
  _tag: 'Success' as const,
  value,
  fetching: false,
  stale: false,
  paused: false,
  hasOlder: false,
  loadingOlder: false,
  at: 0,
});

const seen = {
  data: {
    catalog: {
      value: loaded({
        connect: [{ version: '2.0.0', provides: {} }],
        apps: [{ id: 'todos', versions: [manifest] }],
      }),
    },
    chosen: {
      value: loaded({ revision: 4, connect: '2.0.0', apps: [] }),
    },
  },
};

describe('a choice', () => {
  it('is sent with the revision it was made from', () => {
    expect(
      chosenWith(seen, {
        _tag: 'ComputerTurned',
        id: 'todos',
        computerId: 'ada-mini',
        enabled: true,
      }),
    ).toEqual({
      basedOn: 4,
      connect: '2.0.0',
      apps: [
        {
          id: 'todos',
          version: '1.0.0',
          onNewComputers: false,
          computers: [{ computerId: 'ada-mini', enabled: true }],
        },
      ],
    });
  });

  it('refused because it was made from an older read shows why, and reads the choice again', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.map(Story.make(Apps), (s) => {
          s.send({ _tag: 'ChoiceRefused', why: MOVED });
          expect(s.model.refused).toBe(MOVED);
          s.expectRunning('chosen.refresh');
        }),
      ),
    ));
});
