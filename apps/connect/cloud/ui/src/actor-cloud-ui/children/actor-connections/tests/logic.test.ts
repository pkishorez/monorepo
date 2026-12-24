import { describe, expect, it } from 'vitest';
import type { Connections } from '../../../shared/index.ts';
import { differences, missing, reachable } from '../shared/index.ts';

const account = {
  id: 'ada',
  email: 'ada@kestack.test',
  name: 'Ada',
  image: null,
};

const read = <A>(value: A) => ({
  status: 'ready' as const,
  value: {
    _tag: 'Success' as const,
    value,
    fetching: false,
    stale: false,
    paused: false,
    hasOlder: false,
    loadingOlder: false,
    at: 0,
  },
});

const online = {
  _tag: 'Online' as const,
  address: 'https://ada.test',
  key: 'one',
};

const seenWith = (
  status:
    | typeof online
    | { readonly _tag: 'Stopped' }
    | { readonly _tag: 'Offline'; readonly why: string },
  connections: Connections,
) => ({
  props: { account, connections },
  data: {
    computers: read({
      computers: [
        {
          computerId: 'ada-mini',
          name: 'Ada-Mini',
          status,
          connectVersion: '0.0.2',
          launcherVersion: '0.0.1',
          problem: null,
          lastHeardAt: '2026-01-01T00:00:00.000Z',
          apps: [{ id: 'todos', state: 'Running' as const }],
        },
      ],
    }),
    releases: read({
      yours: { connect: '0.0.2', apps: { todos: '0.0.1' } },
      latest: { connect: '0.0.2', apps: { todos: '0.0.1' } },
      apps: [],
    }),
  },
});

const running = (id: string, version = '0.0.1') => ({
  id,
  version,
  status: { _tag: 'Running' as const, key: 'one' },
});

const connected = (...apps: ReadonlyArray<ReturnType<typeof running>>) => ({
  'ada-mini': { link: 'Online' as const, seen: { apps, leftBehind: [] } },
});

describe('Connections', () => {
  it('dials only Computers that are online', () => {
    expect(reachable(seenWith(online, {}))).toEqual([
      { computerId: 'ada-mini', address: 'https://ada.test', key: 'one' },
    ]);
    expect(reachable(seenWith({ _tag: 'Stopped' }, {}))).toEqual([]);
  });

  it('misses a Computer that should be online, never a stopped one', () => {
    expect(missing(seenWith(online, connected(running('todos'))))).toEqual([]);
    expect(missing(seenWith({ _tag: 'Stopped' }, {}))).toEqual([]);
    expect(missing(seenWith({ _tag: 'Offline', why: 'No' }, {}))).toEqual([
      'ada-mini',
    ]);
    expect(
      missing(
        seenWith(online, { 'ada-mini': { link: 'Unreached', seen: null } }),
      ),
    ).toEqual(['ada-mini']);
  });

  it('sees that a Computer runs other Apps than Cloud said', () => {
    expect(differences(seenWith(online, connected(running('todos'))))).toEqual(
      [],
    );
    expect(
      differences(
        seenWith(online, connected(running('todos'), running('notes'))),
      ),
    ).toHaveLength(1);
    expect(
      differences(seenWith(online, connected(running('todos', '0.0.2')))),
    ).toHaveLength(1);
  });
});
