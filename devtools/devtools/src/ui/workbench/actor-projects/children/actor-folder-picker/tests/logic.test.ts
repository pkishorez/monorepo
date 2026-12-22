import { Effect, Schema } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import type { Steps } from '@kestack/kabuki/fake/types';
import { FolderPicker } from '../index.js';

const BLOG = '/Users/ada/code/blog';

const story = (play: (s: Steps<typeof FolderPicker>) => void) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(FolderPicker, {}), play)),
  );

const asked = Schema.Union([
  Schema.TaggedStruct('FolderEntered', { path: Schema.String }),
  Schema.TaggedStruct('ProjectPicked', { folder: Schema.String }),
]);

const rules = {
  invariant: ({
    state,
    running,
  }: {
    readonly state: { readonly _tag: string };
    readonly running: ReadonlyArray<{ readonly name: string }>;
  }) =>
    (state._tag === 'Adding') ===
    running.some(({ name }) => name === 'AddProject.run'),
  commands: {
    'AddProject.run': [
      { _tag: 'Added' as const, project: 'blog' },
      { _tag: 'Refused' as const, message: 'No.' },
    ],
  },
};

describe('FolderPicker', () => {
  it('adds the folder picked and says which project it became', () =>
    story((s) => {
      s.send({ _tag: 'ProjectPicked', folder: BLOG });
      expect(s.state).toEqual({ _tag: 'Adding', folder: BLOG });
      s.resolve('AddProject.run', { _tag: 'Added', project: 'blog' });
      s.emitted({ _tag: 'Chosen', project: 'blog' });
    }));

  it('says why a folder was refused, until another is opened', () =>
    story((s) => {
      s.send({ _tag: 'ProjectPicked', folder: BLOG });
      s.resolve('AddProject.run', { _tag: 'Refused', message: 'No.' });
      expect(s.state).toEqual({ _tag: 'Choosing', refused: 'No.' });
      s.send({ _tag: 'FolderEntered', path: '/Users/ada' });
      expect(s.state).toEqual({ _tag: 'Choosing', refused: null });
      expect(s.model.path).toBe('/Users/ada');
    }));

  it('adds one at a time', () =>
    story((s) => {
      s.send({ _tag: 'ProjectPicked', folder: BLOG });
      s.send({ _tag: 'ProjectPicked', folder: '/Users/ada/code/shop' });
      s.send({ _tag: 'FolderEntered', path: '/Users/ada' });
      expect(s.state).toEqual({ _tag: 'Adding', folder: BLOG });
      expect(s.model.path).toBeNull();
      s.expectRunning('AddProject.run');
    }));

  it('is adding exactly while a project is being added, in generated Stories', () =>
    Effect.runPromise(
      Story.check(FolderPicker, {}, { ...rules, messages: asked }),
    ));

  it('is adding exactly while a project is being added, in every Story', () => {
    expect(
      Story.explore(
        FolderPicker,
        {},
        {
          ...rules,
          messages: [
            { _tag: 'FolderEntered', path: '/Users/ada/code' },
            { _tag: 'ProjectPicked', folder: BLOG },
          ],
          depth: 10,
        },
      ).closed,
    ).toBe(true);
  });
});
