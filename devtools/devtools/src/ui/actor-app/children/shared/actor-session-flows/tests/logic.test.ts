import type { SessionKind } from '@kestack/devtools-kabuki/devtools';
import { describe, expect, it } from 'vitest';
import { showing } from '../shared/index.js';

const session = (
  name: string,
  leftAt: number | null = null,
  status: 'Connected' | 'Reconnecting' = 'Connected',
) => ({
  name,
  app: 'hybrid',
  kind: 'Page' as SessionKind,
  isOnFakes: false,
  environment: 'localhost:5173',
  url: 'http://localhost:5173/',
  origin: null,
  connectedAt: 0,
  status,
  leftAt,
});

const seen = (sessions: ReadonlyArray<ReturnType<typeof session>>) => ({
  props: { name: 'calm-otter' },
  data: {
    sessions: {
      value: {
        _tag: 'Success' as const,
        value: { sessions },
        fetching: false,
        stale: false,
      },
    },
  },
});

describe('showing', () => {
  it('is connecting until DevTools first answers', () => {
    expect(
      showing({
        props: { name: 'calm-otter' },
        data: { sessions: { value: { _tag: 'Pending' as const } } },
      }),
    ).toBe('connecting');
  });

  it('is open while the app is there, and gone, waiting for it, while DevTools lists no app of its name', () => {
    expect(showing(seen([session('calm-otter')]))).toBe('open');
    expect(showing(seen([session('swift-raven')]))).toBe('gone');
    expect(showing(seen([]))).toBe('gone');
  });

  it('is reconnecting while the app dials again', () => {
    expect(showing(seen([session('calm-otter', 1, 'Reconnecting')]))).toBe(
      'reconnecting',
    );
  });

  it('is unreachable when DevTools has never answered', () => {
    expect(
      showing({
        props: { name: 'calm-otter' },
        data: {
          sessions: {
            value: {
              _tag: 'Failure' as const,
              error: { _tag: 'ReplicaSyncError', message: 'down' },
              value: null,
              fetching: false,
              failures: 1,
            },
          },
        },
      }),
    ).toBe('unreachable');
  });
});
