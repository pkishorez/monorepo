import { describe, expect, it } from 'vitest';
import {
  groupsOf,
  metaOf,
  toneOfState,
  type Row,
} from '../children/actor-sessions/logic/shared/index.ts';
import { openSessionOf, sessionRouteOf } from '../logic/shared/index.ts';

const row = (
  id: string,
  key: string,
  projectId: string,
  project: string,
): Row => ({
  key,
  id,
  title: id,
  place: key === 'ada/default' ? 'Ada-MacBook' : 'studio-mini',
  project,
  projectId,
  tone: 'idle',
  needsYou: false,
  at: 0,
  current: false,
  writable: true,
});

const ROWS = [
  row('a', 'ada/default', 'p1', 'app'),
  row('b', 'mini/default', 'p2', 'app'),
  row('c', 'ada/default', 'p1', 'app'),
];

describe('the session list’s groups', () => {
  it('is one untitled group by None, rows in their order', () => {
    expect(groupsOf(ROWS, 'none')).toEqual([
      { id: '', title: null, rows: ROWS },
    ]);
  });

  it('groups by Computer and by Project in the order rows first come', () => {
    expect(
      groupsOf(ROWS, 'computer').map(({ title, rows }) => [
        title,
        rows.map(({ id }) => id),
      ]),
    ).toEqual([
      ['Ada-MacBook', ['a', 'c']],
      ['studio-mini', ['b']],
    ]);
    expect(groupsOf(ROWS, 'project').map(({ title }) => title)).toEqual([
      'app · Ada-MacBook',
      'app · studio-mini',
    ]);
  });

  it('says on a row only what its group does not', () => {
    expect(metaOf(ROWS[0]!, 'none')).toBe('Ada-MacBook · app');
    expect(metaOf(ROWS[0]!, 'computer')).toBe('app');
    expect(metaOf(ROWS[0]!, 'project')).toBeNull();
  });
});

describe('a Session’s dot and place in the URL', () => {
  it('breathes while running and is red when it failed or was cut off', () => {
    expect(toneOfState('running')).toBe('busy');
    expect(toneOfState('interrupted')).toBe('failed');
    expect(toneOfState('idle')).toBe('idle');
  });

  it('is a page under code that reads back the same', () => {
    const route = sessionRouteOf({ key: 'ada/default', session: 's1' });
    expect(route).toEqual({
      _tag: 'code',
      page: {
        _tag: 'Session',
        computer: 'ada',
        name: 'default',
        session: 's1',
      },
    });
    expect(openSessionOf(route)).toEqual({ key: 'ada/default', session: 's1' });
  });
});
