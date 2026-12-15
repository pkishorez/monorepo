import { IR, and, eq, inArray, or } from '@tanstack/db';
import { describe, expect, it } from 'vitest';
import { Partition, Sync, Where, plan } from '../index.js';

const none = Sync.snapshot({
  fetch: () => {
    throw new Error('unused');
  },
});

const tasks = [
  Partition.by(['projectId'], () => none),
  Partition.by(['assigneeId'], () => none),
  Partition.all(() => none),
];

const ref = (field: string) => new IR.PropRef(['task', field]);

describe('the partition planner', () => {
  it('eq(projectId) uses #1', () => {
    expect(
      plan(
        tasks,
        Where.fromExpression(eq(ref('projectId'), 'p1'), 'task'),
        false,
      ),
    ).toEqual({
      _tag: 'Planned',
      keys: [{ index: 0, values: ['p1'] }],
    });
  });

  it('and(eq(projectId), eq(assigneeId)) uses #1: the first match wins', () => {
    const where = Where.fromExpression(
      and(eq(ref('projectId'), 'p1'), eq(ref('assigneeId'), 'u1')),
      'task',
    );
    expect(plan(tasks, where, false)).toEqual({
      _tag: 'Planned',
      keys: [{ index: 0, values: ['p1'] }],
    });
  });

  it('inArray(projectId) uses #1 for each', () => {
    const where = Where.fromExpression(
      inArray(ref('projectId'), ['p1', 'p2']),
      'task',
    );
    expect(plan(tasks, where, false)).toEqual({
      _tag: 'Planned',
      keys: [
        { index: 0, values: ['p1'] },
        { index: 0, values: ['p2'] },
      ],
    });
  });

  it('or(eq(projectId), eq(assigneeId)) uses #1 and #2', () => {
    const where = Where.fromExpression(
      or(eq(ref('projectId'), 'p1'), eq(ref('assigneeId'), 'u1')),
      'task',
    );
    expect(plan(tasks, where, false)).toEqual({
      _tag: 'Planned',
      keys: [
        { index: 0, values: ['p1'] },
        { index: 1, values: ['u1'] },
      ],
    });
  });

  it('no where uses all, or fails unless cached only', () => {
    expect(plan(tasks, Where.all, false)).toEqual({
      _tag: 'Planned',
      keys: [{ index: 2, values: [] }],
    });
    const narrow = tasks.slice(0, 2);
    expect(plan(narrow, Where.all, false)._tag).toBe('Unplanned');
    expect(plan(narrow, Where.all, true)).toEqual({
      _tag: 'Planned',
      keys: [{ index: -1, values: [] }],
    });
  });

  it('reads a where from loadSubset, where refs carry no alias', () => {
    expect(
      Where.fromExpression(eq(new IR.PropRef(['projectId']), 'p9')),
    ).toEqual([{ projectId: ['p9'] }]);
  });
});
