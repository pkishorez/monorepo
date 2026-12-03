import { describe, expect, it } from 'vitest';
import type { Card, Column } from '@kestack/connect-plugin-board/api';
import { Exit } from 'effect';
import { init, updates } from '../logic/index.ts';
import {
  arranged,
  columnPropsOf,
  failedText,
  isStill,
} from '../logic/shared/index.ts';

const card = (id: string, column: Column, rank: number): Card => ({
  id,
  title: id,
  column,
  rank,
  createdAt: 0,
  updatedAt: 0,
});

const cards = [
  card('a', 'todo', 1),
  card('b', 'todo', 2),
  card('c', 'doing', 1),
];

const where = (list: ReadonlyArray<Card>) =>
  list.map(({ id, column }) => `${column}:${id}`);

type Data = Parameters<typeof columnPropsOf>[0];

const update = (
  message: { readonly _tag: string; readonly [field: string]: unknown },
  data: unknown,
) =>
  (updates as Record<string, (message: unknown, data: unknown) => unknown>)[
    message._tag
  ]?.(message, data);

const board = (model: Partial<Data['model']> = {}) =>
  ({
    model: { ...init(undefined as never).model, cards, ...model },
  }) as unknown as Data;

describe('arranged', () => {
  it('shows a card above the one named, in its new column', () => {
    expect(
      where(arranged(cards, { id: 'b', column: 'doing', before: 'c' })),
    ).toEqual(['todo:a', 'doing:b', 'doing:c']);
  });

  it('shows a card at the end of its column when no card, or a card elsewhere, is named', () => {
    expect(
      where(arranged(cards, { id: 'a', column: 'todo', before: null })),
    ).toEqual(['todo:b', 'doing:c', 'todo:a']);
    expect(
      where(arranged(cards, { id: 'a', column: 'done', before: 'c' })),
    ).toEqual(['todo:b', 'doing:c', 'done:a']);
  });

  it('leaves the cards as they are for a card moved onto itself, or one it does not have', () => {
    expect(arranged(cards, { id: 'a', column: 'done', before: 'a' })).toBe(
      cards,
    );
    expect(arranged(cards, { id: 'x', column: 'done', before: null })).toBe(
      cards,
    );
  });
});

describe('isStill', () => {
  it('knows a move that would leave a card where it is', () => {
    expect(isStill(cards, { id: 'a', column: 'todo', before: 'b' })).toBe(true);
    expect(isStill(cards, { id: 'b', column: 'todo', before: null })).toBe(
      true,
    );
    expect(isStill(cards, { id: 'b', column: 'todo', before: 'b' })).toBe(true);
    expect(isStill(cards, { id: 'a', column: 'todo', before: null })).toBe(
      false,
    );
    expect(isStill(cards, { id: 'b', column: 'doing', before: null })).toBe(
      false,
    );
  });
});

describe('a move', () => {
  it('shows the card where it goes until its own call ends', () => {
    const asked = update(
      { _tag: 'MoveAsked', id: 'a', column: 'doing', before: 'c' },
      board(),
    );
    const moving = { id: 'a', column: 'doing', before: 'c', at: 1 };
    expect(asked).toMatchObject({
      model: { moving, moves: 1 },
      command: { name: 'move', args: moving },
    });
    const now = board({ moving, moves: 1 } as never);
    expect(where(columnPropsOf(now, 'doing').cards)).toEqual([
      'doing:a',
      'doing:c',
    ]);
    expect(update({ _tag: 'MoveEnded', at: 0 }, now)).toEqual({});
    expect(update({ _tag: 'MoveEnded', at: 1 }, now)).toEqual({
      model: { moving: null },
    });
  });

  it('asks for nothing when the card would stay where it is', () => {
    expect(
      update(
        { _tag: 'MoveAsked', id: 'a', column: 'todo', before: 'b' },
        board(),
      ),
    ).toEqual({});
  });
});

describe('a rename', () => {
  it('shows the new title until its own call ends, wherever the card goes', () => {
    const asked = update(
      { _tag: 'RenameAsked', id: 'a', title: 'Ship' },
      board(),
    ) as { model: Data['model'] };
    expect(asked).toEqual({
      model: { renaming: { a: 'Ship' } },
      command: { name: 'rename', args: { id: 'a', title: 'Ship' } },
    });
    const renaming = board(asked.model);
    expect(
      columnPropsOf(renaming, 'todo').cards.map(({ title }) => title),
    ).toEqual(['Ship', 'b']);
    expect(update({ _tag: 'RenameEnded', id: 'a' }, renaming)).toEqual({
      model: { renaming: {} },
    });
  });
});

describe('a drag', () => {
  it('shows where the card would land, but not where it already is', () => {
    const over = board({
      dragging: 'a',
      drop: { column: 'doing', before: 'c' },
    });
    expect(columnPropsOf(over, 'doing')).toMatchObject({
      showsDrop: true,
      dropBefore: 'c',
    });
    expect(columnPropsOf(over, 'todo')).toMatchObject({ showsDrop: false });
    const still = board({
      dragging: 'a',
      drop: { column: 'todo', before: 'b' },
    });
    expect(columnPropsOf(still, 'todo')).toMatchObject({ showsDrop: false });
    const end = board({
      dragging: 'a',
      drop: { column: 'done', before: null },
    });
    expect(columnPropsOf(end, 'done')).toMatchObject({
      showsDrop: true,
      dropBefore: null,
    });
  });

  it('forgets the landing place once the card leaves its column', () => {
    const over = board({
      dragging: 'a',
      drop: { column: 'doing', before: null },
    });
    expect(update({ _tag: 'DragLeft', column: 'todo' }, over)).toEqual({});
    expect(update({ _tag: 'DragLeft', column: 'doing' }, over)).toEqual({
      model: { drop: null },
    });
  });

  it('moves the dragged card where it is dropped, and ends the drag', () => {
    const over = board({
      dragging: 'a',
      drop: { column: 'doing', before: null },
    });
    expect(
      update({ _tag: 'Dropped', column: 'doing', before: null }, over),
    ).toMatchObject({
      model: { dragging: null, drop: null, moves: 1 },
      command: { name: 'move' },
    });
    expect(
      update({ _tag: 'Dropped', column: 'todo', before: 'b' }, over),
    ).toEqual({ model: { dragging: null, drop: null } });
    expect(
      update({ _tag: 'Dropped', column: 'done', before: null }, board()),
    ).toEqual({});
  });
});

describe('a call that fails', () => {
  it('says a card is gone when the board no longer has it, or what failed', () => {
    expect(failedText(Exit.void, 'Could not move the card.')).toBeNull();
    expect(
      failedText(
        Exit.fail({ _tag: 'CardNotFound', id: 'a' }),
        'Could not move the card.',
      ),
    ).toBe('That card is gone: it was deleted, maybe on another device.');
    expect(failedText(Exit.fail('offline'), 'Could not move the card.')).toBe(
      'Could not move the card.',
    );
  });
});
