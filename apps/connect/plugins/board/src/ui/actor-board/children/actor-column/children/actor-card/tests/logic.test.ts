import { describe, expect, it } from 'vitest';
import { init, updates } from '../logic/index.ts';
import { neighbours, shortened } from '../logic/shared/index.ts';

const update = (
  message: { readonly _tag: string; readonly [field: string]: unknown },
  data: unknown,
) =>
  (updates as Record<string, (message: unknown, data: unknown) => unknown>)[
    message._tag
  ]?.(message, data);

const card = (
  model: Partial<ReturnType<typeof init>['model']>,
  title = 'Plan',
) => ({
  model: { ...init({ id: 'a' }).model, ...model },
  props: { title, column: 'todo', dragging: false },
});

describe('neighbours', () => {
  it('gives the columns either side, or null at an edge', () => {
    expect(neighbours('todo')).toEqual({ previous: null, next: 'doing' });
    expect(neighbours('doing')).toEqual({ previous: 'todo', next: 'done' });
    expect(neighbours('done')).toEqual({ previous: 'doing', next: null });
  });
});

describe('shortened', () => {
  it('cuts a long title to fit, with an ellipsis', () => {
    expect(shortened('short', 10)).toBe('short');
    expect(shortened('a long title here', 8)).toBe('a long…');
  });
});

describe('renaming a card', () => {
  it('starts from the title shown, the one being saved included', () => {
    expect(update({ _tag: 'EditStarted' }, card({}, 'Ship'))).toEqual({
      model: { editing: true, draft: 'Ship' },
    });
  });

  it('hands the new title up trimmed, for the board to show and save', () => {
    expect(
      update({ _tag: 'EditSaved' }, card({ editing: true, draft: ' Ship ' })),
    ).toEqual({
      model: { editing: false },
      emit: { _tag: 'Renamed', title: 'Ship' },
    });
  });

  it('saves nothing for a blank or unchanged title, or once the edit is over', () => {
    const saved = { _tag: 'EditSaved' as const };
    expect(update(saved, card({ editing: true, draft: ' ' }))).toEqual({
      model: { editing: false },
    });
    expect(update(saved, card({ editing: true, draft: 'Plan' }))).toEqual({
      model: { editing: false },
    });
    expect(update(saved, card({ draft: 'Ship' }))).toEqual({});
  });

  it('asks before it deletes, naming the title shown', () => {
    expect(update({ _tag: 'RemoveAsked' }, card({}, 'Ship'))).toEqual({
      command: { name: 'remove', args: { id: 'a', title: 'Ship' } },
    });
  });
});
