import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Apps } from '../index.ts';
import {
  appCards,
  onlineReaches,
  openTargets,
  updates,
} from '../shared/index.ts';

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

const app = (id: string, name: string) => ({
  id,
  name,
  icon: 'check',
  description: '',
});

const computer = (computerId: string) => ({
  computerId,
  name: computerId,
  connectVersion: '1.0.0',
  launcherVersion: '1.0',
  problem: null,
  lastHeardAt: '2026-01-01T00:00:00.000Z',
  apps: ['todos'],
});

const seen = {
  data: {
    releases: {
      value: loaded({
        yours: { connect: '1.0.0', apps: { todos: '1.0.0' } },
        latest: { connect: '1.1.0', apps: { todos: '1.0.0', notes: '2.0.0' } },
        apps: [app('todos', 'Todos'), app('notes', 'Notes')],
      }),
    },
    known: {
      value: loaded({
        computers: [
          {
            ...computer('mac'),
            status: {
              _tag: 'Online' as const,
              address: 'http://mac.test',
              key: 'key',
            },
          },
          { ...computer('mini'), status: { _tag: 'Stopped' as const } },
        ],
      }),
    },
  },
};

describe('what the User sees', () => {
  it('an App shows only once it is in the versions the User is on', () => {
    expect(appCards(seen).map(({ id }) => id)).toEqual(['todos']);
  });

  it('Update names everything newer, a new App included', () => {
    expect(updates(seen)).toEqual(['Connect 1.1.0', 'Notes 2.0.0']);
  });

  it('an App opens only from a Computer that is online and has it', () => {
    expect(openTargets(seen, 'todos').map(({ name }) => name)).toEqual(['mac']);
    expect(openTargets(seen, 'notes')).toEqual([]);
  });

  it('a change is told only to the Computers it can reach', () => {
    expect(onlineReaches(seen)).toEqual([
      { address: 'http://mac.test', key: 'key' },
    ]);
    expect(onlineReaches(seen, 'mini')).toEqual([]);
  });
});

it('a refused change shows why, until the next one', () =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(Story.make(Apps), (s) => {
        s.send({ _tag: 'ChangeRefused', why: 'Cloud is away' });
        expect(s.model.refused).toBe('Cloud is away');
        s.send({ _tag: 'UpdateAsked' });
        s.expectRunning('UpdateEverything.run');
        expect(s.model.refused).toBeNull();
      }),
    ),
  ));
