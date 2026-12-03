import { describe, expect, it } from 'vitest';
import {
  changesOf,
  droppedKeys,
  instanceStateOf,
  openKeyOf,
  toneOf,
} from '../logic/shared/index.ts';
import {
  blockOf,
  reasonOf,
} from '../instance/actor-todo-screen/logic/shared/index.ts';

const work = {
  computer: 'ada',
  computerName: 'Ada-MacBook',
  name: 'work',
  status: { _tag: 'Ready' as const },
  reachable: true,
};

describe('which saved data goes', () => {
  it('drops only the Instances a live list no longer has', () => {
    expect(
      droppedKeys(['ada/work', 'ada/default', 'mini/default'], ['ada/work']),
    ).toEqual(['ada/default', 'mini/default']);
  });

  it('keeps everything a live list still has', () => {
    expect(droppedKeys(['ada/work'], ['ada/work'])).toEqual([]);
  });
});

describe('what a write is refused for', () => {
  it('refuses every write while this device is offline', () => {
    expect(blockOf(false, work)).toEqual({ _tag: 'Offline' });
    expect(reasonOf(blockOf(false, work))).toBe(
      'You’re offline. You can add to-dos once you’re back.',
    );
  });

  it('refuses while the Computer is unreachable', () => {
    const away = { ...work, reachable: false };
    expect(blockOf(true, away)).toEqual({
      _tag: 'Away',
      computer: 'Ada-MacBook',
    });
    expect(reasonOf(blockOf(true, away))).toBe(
      'You can add to-dos once Ada-MacBook is back.',
    );
  });

  it('refuses while the Instance is not Ready', () => {
    const failed = {
      ...work,
      reachable: false,
      status: { _tag: 'Failed' as const, why: 'Docker is not available' },
    };
    expect(blockOf(true, failed)).toMatchObject({ _tag: 'NotRunning' });
  });

  it('allows writes to a reachable, Ready Instance while online', () => {
    expect(blockOf(true, work)).toBeNull();
    expect(reasonOf(null)).toBeNull();
  });
});

describe('what the Watch stream changes', () => {
  const todo = { id: 'a', title: 'Ship', done: false, createdAt: 1 };

  it('keeps only what changed, and what went', () => {
    const first = changesOf({}, [todo]);
    expect(first.changed).toEqual([todo]);
    expect(first.gone).toEqual([]);
    const same = changesOf(first.seen, [todo]);
    expect(same.changed).toEqual([]);
    const done = changesOf(first.seen, [{ ...todo, done: true }]);
    expect(done.changed).toHaveLength(1);
    expect(changesOf(done.seen, []).gone).toEqual(['a']);
  });
});

describe('which Instance the list marks open', () => {
  const at = (page?: object) =>
    ({ props: { route: { page } } }) as unknown as Parameters<
      typeof openKeyOf
    >[0];

  it('reads the Instance page from the Route shown', () => {
    expect(
      openKeyOf(at({ _tag: 'Instance', computer: 'ada', name: 'work' })),
    ).toBe('ada/work');
  });

  it('marks none on the Plugin’s own page', () => {
    expect(openKeyOf(at())).toBeNull();
  });
});

describe('what the list of Instances says of one', () => {
  const away = { ...work, reachable: false };

  it('says nothing of a Ready Instance', () => {
    expect(instanceStateOf(true, work)).toBeNull();
  });

  it('says its Computer is offline while this device is online', () => {
    expect(instanceStateOf(true, away)).toBe('Offline');
  });

  it('keeps its last Status while this device is offline', () => {
    expect(instanceStateOf(false, away)).toBeNull();
  });

  it('names a state that isn’t Ready in a word', () => {
    expect(
      instanceStateOf(true, {
        ...work,
        status: { _tag: 'Failed', why: 'Docker is not available.' },
      }),
    ).toBe('Failed');
    expect(instanceStateOf(true, { ...work, status: null })).toBe('No report');
  });

  it('says the line a Ready Instance set, coloured by its kind', () => {
    const slow = {
      ...work,
      status: {
        _tag: 'Ready' as const,
        line: 'Sync is behind',
        kind: 'warning' as const,
      },
    };
    expect(instanceStateOf(true, slow)).toBe('Sync is behind');
    expect(toneOf(slow)).toBe('busy');
    expect(toneOf(work)).toBe('ready');
  });
});
