import type { SessionKind } from '@kestack/devtools-kabuki/devtools';
import { describe, expect, it } from 'vitest';
import { home, isStale } from '../shared/index.js';

const session = (
  name: string,
  app: string,
  leftAt: number | null = null,
  status: 'Connected' | 'Reconnecting' = 'Connected',
) => ({
  name,
  app,
  kind: 'Page' as SessionKind,
  isOnFakes: false,
  environment: 'localhost:5173',
  url: 'http://localhost:5173/',
  origin: null,
  connectedAt: 0,
  status,
  leftAt,
});

const read = (sessions: ReadonlyArray<ReturnType<typeof session>>) => ({
  _tag: 'Success' as const,
  value: { sessions },
  fetching: false,
  stale: false,
  paused: false,
  hasOlder: false,
  loadingOlder: false,
  at: 0,
});

const down = {
  _tag: 'Failure' as const,
  error: { _tag: 'ReplicaSyncError' as const, message: 'down' },
  value: null,
  fetching: false,
  failures: 1,
};

describe('home', () => {
  it('says what Home shows, from what DevTools answered', () => {
    expect(home({ _tag: 'Pending' })).toBe('loading');
    expect(home(down)).toBe('unreachable');
    expect(home(read([]))).toBe('none');
    expect(home(read([session('calm-otter', 'hybrid')]))).toBe('some');
  });
});

describe('isStale', () => {
  it('is true only when DevTools stopped answering after it listed something', () => {
    expect(isStale({ ...down, value: { sessions: [] } })).toBe(true);
    expect(isStale(down)).toBe(false);
    expect(isStale(read([]))).toBe(false);
    expect(isStale({ _tag: 'Pending' })).toBe(false);
  });
});
