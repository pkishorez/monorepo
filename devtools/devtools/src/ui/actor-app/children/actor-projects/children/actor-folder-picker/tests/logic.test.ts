import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { FolderPicker } from '../index.js';

const mounted = { props: { opening: false, refused: null } };

describe('FolderPicker', () => {
  it('starts at the home folder, and clears the filter in each folder it goes to', () =>
    Effect.runPromise(
      Effect.scoped(
        Effect.map(Story.make(FolderPicker, mounted), (s) => {
          expect(s.model).toEqual({ path: '~', filter: '' });
          s.send({ _tag: 'FilterChanged', filter: 'code' });
          expect(s.model.filter).toBe('code');
          s.send({ _tag: 'FolderEntered', path: '~/code' });
          expect(s.model).toEqual({ path: '~/code', filter: '' });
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
});
