import { describe, expect, it } from 'vitest';
import type { ReplicaStorageShape, Unsent } from '../../../contract/index.js';
import type { Change, LiveTable } from '../table/index.js';
import { overlayIn } from '../unsent.js';

const storage = {
  local: (_key: string, make: () => unknown) => make(),
} as unknown as ReplicaStorageShape;

const world = (saved: Record<string, object>) => {
  const rows = new Map(Object.entries(saved));
  const listeners = new Set<(changes: ReadonlyArray<Change>) => void>();
  const table = {
    path: 'todos',
    row: (id: string) => rows.get(id),
    watch: (listener: (changes: ReadonlyArray<Change>) => void) => {
      listeners.add(listener);
      listener(
        Array.from(rows, ([id, row]) => ({ _tag: 'put' as const, id, row })),
      );
      return () => void listeners.delete(listener);
    },
  } as unknown as LiveTable;
  const overlay = overlayIn(storage);
  const seen = new Map<string, unknown>();
  const stop = overlay.over(table).watch((changes) => {
    for (const change of changes)
      if (change._tag === 'remove') seen.delete(change.id);
      else seen.set(change.id, { ...change.row, $: change.pending });
  });
  const save = (id: string, row: object) => {
    rows.set(id, row);
    for (const listener of listeners) listener([{ _tag: 'put', id, row }]);
  };
  return { ...overlay, save, stop, shown: () => Object.fromEntries(seen) };
};

const at = { path: 'todos', id: 'a' };
const set = (field: string, value: unknown): Unsent => ({
  ...at,
  op: 'update',
  change: (draft: any) => {
    draft[field] = value;
  },
});

describe('changes that are not sent', () => {
  it('are laid over a saved row in order, and each comes off alone', () => {
    const saved = { id: 'a', title: 'saved', tags: ['x'] };
    const { put, drop, shown, save } = world({ a: saved });
    put('two', 2, [set('title', 'two')]);
    put('one', 1, [set('title', 'one'), set('done', true)]);
    expect(shown().a).toMatchObject({ title: 'two', done: true, $: 'update' });
    save('a', { ...saved, title: 'newer', tags: ['y'] });
    expect(shown().a).toMatchObject({ title: 'two', tags: ['y'] });
    drop('two');
    expect(shown().a).toMatchObject({ title: 'one', done: true });
    drop('one');
    expect(shown().a).toEqual({
      id: 'a',
      title: 'newer',
      tags: ['y'],
      $: undefined,
    });
  });

  it('never change the saved row, even deep inside it', () => {
    const saved = { id: 'a', tags: ['x'] };
    const { put, shown } = world({ a: saved });
    put('one', 1, [
      { ...at, op: 'update', change: (draft: any) => draft.tags.push('y') },
    ]);
    expect(shown().a).toMatchObject({ tags: ['x', 'y'] });
    expect(saved.tags).toEqual(['x']);
  });

  it('show an insert, hide a delete, and skip an update that throws', () => {
    const { put, shown } = world({ a: { id: 'a', title: 'saved' } });
    put('new', 1, [
      { path: 'todos', id: 'b', op: 'insert', row: { id: 'b', title: 'new' } },
    ]);
    put('bad', 2, [
      {
        ...at,
        op: 'update',
        change: () => {
          throw new Error('bad');
        },
      },
    ]);
    expect(shown()).toMatchObject({
      a: { title: 'saved' },
      b: { $: 'insert' },
    });
    put('gone', 3, [{ ...at, op: 'delete' }]);
    expect(shown().a).toBeUndefined();
  });

  it('are taken off a view that stops watching', () => {
    const { put, stop, shown } = world({ a: { id: 'a', title: 'saved' } });
    put('one', 1, [
      set('title', 'one'),
      { path: 'todos', id: 'b', op: 'insert', row: { id: 'b' } },
    ]);
    stop();
    expect(shown()).toEqual({ a: { id: 'a', title: 'saved', $: undefined } });
  });
});
