import { describe, expect, it } from 'vitest';
import { isThing, problemWithThing } from '../shared/index.ts';

type Seen = Parameters<typeof problemWithThing>[0];

const MILK = {
  _v: 'v1' as const,
  list: 'inbox',
  todoId: 'milk',
  title: 'Milk',
  done: false,
  createdAt: '2026-01-01T00:00:00.000Z',
};

const mini = (reachable: boolean) => ({
  computerId: 'ada-mini',
  name: 'Ada-Mini',
  reachable,
});

const listed = <Row>(value: ReadonlyArray<Row>) => ({
  _tag: 'Success' as const,
  value,
  fetching: false,
  stale: false,
  paused: false,
  hasOlder: false,
  loadingOlder: false,
  at: 0,
});

const seen = (id: string | null, reachable = true): Seen =>
  ({
    data: {
      thing: {
        status: 'ready',
        value:
          id === null
            ? null
            : { collection: 'Todos', id, computerId: 'ada-mini' },
      },
      computers: {
        status: 'ready',
        value: { all: [mini(reachable)], chosen: null },
      },
      todos: {
        status: 'ready',
        value: [{ ...mini(reachable), read: listed([MILK]) }],
      },
      release: { status: 'ready', value: null },
    },
  }) as unknown as Seen;

describe('a todo opened from a chat', () => {
  it('is told apart by its Computer too', () => {
    expect(isThing(seen('milk'), 'ada-mini', 'milk')).toBe(true);
    expect(isThing(seen('milk'), 'ada-macbook', 'milk')).toBe(false);
    expect(isThing(seen(null), 'ada-mini', 'milk')).toBe(false);
  });

  it('says why it cannot be shown', () => {
    expect(problemWithThing(seen(null))).toBeNull();
    expect(problemWithThing(seen('milk'))).toBeNull();
    expect(problemWithThing(seen('milk', false))).toBeNull();
    expect(problemWithThing(seen('bread'))).toBe(
      'This todo isn’t there any more',
    );
    expect(problemWithThing(seen('bread', false))).toBe(
      'This todo shows once Ada-Mini is back',
    );
  });
});
