import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { FolderPicker } from '../index.js';
import { activeOf, shownOf, steppedOf, upOf } from '../shared/index.js';

const mounted = { props: { opening: false, refused: null, hidden: false } };

const at = (
  model: { readonly filter?: string; readonly active?: string | null },
  hidden = false,
) => ({
  model: { path: '~', filter: '', active: null, ...model },
  props: { hidden },
  data: {
    folders: {
      value: {
        _tag: 'Success' as const,
        value: {
          path: '~',
          parent: '/Users',
          repository: null,
          folders: [
            { name: 'code', path: '~/code', hidden: false, repository: false },
            {
              name: 'kestack',
              path: '~/kestack',
              hidden: false,
              repository: true,
            },
            {
              name: '.config',
              path: '~/.config',
              hidden: true,
              repository: false,
            },
          ],
        },
      },
    },
  },
});

const names = (seen: ReturnType<typeof at>) =>
  shownOf(seen).map(({ name }) => name);

describe('FolderPicker', () => {
  it('starts at the home folder, and clears the filter and highlight in each folder it goes to', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.map(Story.make(FolderPicker, mounted), (s) => {
          expect(s.model).toEqual({ path: '~', filter: '', active: null });
          s.send({ _tag: 'FilterChanged', filter: 'code' });
          s.send({ _tag: 'FolderPointed', path: '~/code' });
          expect(s.model).toMatchObject({ filter: 'code', active: '~/code' });
          s.send({ _tag: 'FolderEntered', path: '~/code' });
          expect(s.model).toEqual({
            path: '~/code',
            filter: '',
            active: null,
          });
        }),
      ),
    ));

  it('opens nothing until it shows the top folder of a repository', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.map(Story.make(FolderPicker, mounted), (s) => {
          s.send({ _tag: 'OpenAsked' });
          expect(s.model.path).toBe('~');
        }),
      ),
    ));

  it('tells its parent when hidden folders are shown or hidden', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.map(Story.make(FolderPicker, mounted), (s) => {
          s.send({ _tag: 'HiddenShown', shown: true }).emitted({
            _tag: 'HiddenShown',
            shown: true,
          });
        }),
      ),
    ));

  it('leaves hidden folders out, until they are shown', () => {
    expect(names(at({}))).toEqual(['code', 'kestack']);
    expect(names(at({}, true))).toEqual(['code', 'kestack', '.config']);
  });

  it('highlights the first folder, and the arrow keys step through the rest, wrapping', () => {
    expect(activeOf(at({}))).toBe('~/code');
    expect(steppedOf(at({}), 1)).toBe('~/kestack');
    expect(steppedOf(at({ active: '~/kestack' }), 1)).toBe('~/code');
    expect(steppedOf(at({}), -1)).toBe('~/kestack');
    expect(steppedOf(at({ active: '~/kestack' }, true), 1)).toBe('~/.config');
  });

  it('highlights the first folder the filter leaves, when the one highlighted is filtered out', () => {
    expect(activeOf(at({ filter: 'kes', active: '~/code' }))).toBe('~/kestack');
    expect(activeOf(at({ filter: 'nothing' }))).toBeNull();
    expect(steppedOf(at({ filter: 'nothing' }), 1)).toBeNull();
  });

  it('goes up to the folder above', () => {
    expect(upOf(at({}))).toBe('/Users');
  });
});
