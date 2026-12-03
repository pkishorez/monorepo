import { describe, expect, it } from 'vitest';
import { updates } from '../logic/updates.ts';
import {
  editorKeys,
  editorPropsOf,
  openIdOf,
  titleOf,
} from '../logic/shared/index.ts';

const note = (id: string) => ({
  id,
  title: id,
  body: '',
  pinned: false,
  version: 1,
  createdAt: 1,
  updatedAt: 1,
});

const at = (
  page: object | undefined,
  kept: ReadonlyArray<string> = [],
  heard = true,
) =>
  ({
    props: { route: { page } },
    model: { kept },
    data: {
      notes: {
        value: heard
          ? { _tag: 'Listed', notes: [note('a'), note('b')], at: 1 }
          : null,
      },
    },
  }) as unknown as Parameters<typeof editorKeys>[0];

describe('which note is open', () => {
  it('reads the note page from the Route shown', () => {
    expect(openIdOf(at({ _tag: 'Note', id: 'a' }))).toBe('a');
    expect(openIdOf(at(undefined))).toBeNull();
  });
});

describe('which notes have an editor', () => {
  it('has one for the open note once the notes are heard', () => {
    expect(editorKeys(at({ _tag: 'Note', id: 'a' }))).toEqual(['a']);
    expect(editorKeys(at({ _tag: 'Note', id: 'a' }, [], false))).toEqual([]);
  });

  it('keeps one left with an edit not yet saved, beside the open one', () => {
    expect(editorKeys(at({ _tag: 'Note', id: 'a' }, ['b']))).toEqual([
      'a',
      'b',
    ]);
    expect(editorKeys(at(undefined, ['b']))).toEqual(['b']);
    expect(editorKeys(at({ _tag: 'Note', id: 'b' }, ['b']))).toEqual(['b']);
  });

  it('shows only the open one, each with its note as heard', () => {
    const data = at({ _tag: 'Note', id: 'a' }, ['b']);
    expect(editorPropsOf(data, 'a')).toEqual({ note: note('a'), shown: true });
    expect(editorPropsOf(data, 'b').shown).toBe(false);
    expect(editorPropsOf(data, 'gone').note).toBeNull();
  });

  it('keeps an edited note until it says it has settled', () => {
    const kept = (model: { kept: ReadonlyArray<string> }) => model.kept;
    const edited = updates.Edited!({ _tag: 'Edited', id: 'b' }, {
      model: { kept: ['a'] },
    } as never);
    expect(kept(edited.model as never)).toEqual(['a', 'b']);
    expect(
      updates.Edited!({ _tag: 'Edited', id: 'a' }, {
        model: { kept: ['a'] },
      } as never),
    ).toEqual({});
    const settled = updates.Settled!({ _tag: 'Settled', id: 'a' }, {
      model: { kept: ['a', 'b'] },
    } as never);
    expect(kept(settled.model as never)).toEqual(['b']);
  });
});

describe('what a note is called', () => {
  it('is its title, or Untitled when it has none', () => {
    expect(titleOf({ title: 'Plan' })).toBe('Plan');
    expect(titleOf({ title: '  ' })).toBe('Untitled');
  });
});
