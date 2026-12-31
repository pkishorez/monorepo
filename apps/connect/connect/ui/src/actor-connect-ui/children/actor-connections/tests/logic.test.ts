import { describe, expect, it } from 'vitest';
import type { Connections } from '../../../shared/index.ts';
import { reachable } from '../../../shared/index.ts';
import { differences, heardFrom, missing, starting } from '../shared/index.ts';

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
    | {
        readonly _tag: 'Offline';
        readonly why: string;
        readonly isStarting?: boolean;
      },
  computers: Connections['computers'],
  serverSha256 = 'connect-1',
) => ({
  props: { account, connections: { connectServer: 'connect-1', computers } },
  data: {
    computers: read({
      computers: [
        {
          computerId: 'ada-mini',
          name: 'Ada-Mini',
          status,
          serverSha256,
          problem: null,
          lastHeardAt: '2026-01-01T00:00:00.000Z',
          apps: [{ id: 'todos', state: 'Running' as const, local: null }],
        },
      ],
    }),
    apps: read({
      now: [
        {
          id: 'todos',
          name: 'Todos',
          icon: 'list-checks',
          description: 'A list',
          serverSha256: 'todos-1',
          ui: { url: 'https://cloud.test/todos-ui-1', sha256: 'todos-ui-1' },
        },
      ],
      afterUpdate: [],
    }),
  },
});

const running = (id: string, serverSha256 = 'todos-1') => ({
  id,
  serverSha256,
  status: { _tag: 'Running' as const, key: 'one' },
  local: null,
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

  it('dials no Computer on another Connect, and waits for it', () => {
    const seen = seenWith(online, {}, 'connect-2');
    expect(reachable(seen)).toEqual([]);
    expect(missing(seen)).toEqual(['ada-mini']);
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

  it('asks Cloud often only while a Computer is starting', () => {
    const offline = { _tag: 'Offline' as const, why: 'Opening' };
    expect(starting(seenWith({ ...offline, isStarting: true }, {}))).toEqual([
      'cloud',
    ]);
    expect(starting(seenWith(offline, {}))).toEqual([]);
  });

  it('hears a Computer again only when what it says changes, not what Cloud says', () => {
    const before = heardFrom(seenWith(online, connected(running('todos'))));
    expect(
      heardFrom(seenWith(online, connected(running('todos')), 'connect-2')),
    ).toEqual(before);
    expect(heardFrom(seenWith(online, connected()))).not.toEqual(before);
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
      differences(seenWith(online, connected(running('todos', 'todos-2')))),
    ).toHaveLength(1);
  });
});
