import { describe, expect, it } from 'vitest';
import { init, updates } from '../logic/index.ts';

const update = (
  message: { readonly _tag: string; readonly [field: string]: unknown },
  data: unknown,
) =>
  (updates as Record<string, (message: unknown, data: unknown) => unknown>)[
    message._tag
  ]?.(message, data);

const column = (text: string) => ({
  model: { ...init({ column: 'todo' }).model, text },
  props: { cards: [], dragging: null, showsDrop: false, dropBefore: null },
});

describe('adding a card', () => {
  it('adds the trimmed title at once and clears the field', () => {
    expect(update({ _tag: 'AddAsked' }, column('  Ship it '))).toEqual({
      model: { text: '' },
      command: { name: 'add', args: { column: 'todo', title: 'Ship it' } },
    });
  });

  it('adds nothing for a blank title', () => {
    expect(update({ _tag: 'AddAsked' }, column('   '))).toEqual({});
  });

  it('gives the title back when the add fails, unless a new one is typed', () => {
    const failed = {
      _tag: 'AddEnded' as const,
      title: 'Ship it',
      added: false,
    };
    expect(update(failed, column(''))).toEqual({
      model: { text: 'Ship it' },
    });
    expect(update(failed, column('Next'))).toEqual({});
    expect(update({ ...failed, added: true }, column(''))).toEqual({});
  });
});
