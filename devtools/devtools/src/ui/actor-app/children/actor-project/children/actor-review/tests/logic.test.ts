import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { Review } from '../index.js';

const PROPS = {
  project: 'kestack',
  source: { _tag: 'PullRequest', number: 214 },
} as const;

type Steps = Effect.Success<ReturnType<typeof Story.make<typeof Review>>>;

const story = <A>(use: (s: Steps) => A) =>
  Effect.runPromise(
    Effect.scoped(Effect.map(Story.make(Review, { props: PROPS }), use)),
  );

describe('Review', () => {
  it('reloads, and goes back to rest once git has fetched', () =>
    story((s) => {
      s.send({ _tag: 'ReloadAsked' });
      expect(s.state).toEqual({ _tag: 'Reloading' });
      s.resolve('reload', { _tag: 'Reloaded' });
      expect(s.state).toEqual({ _tag: 'Idle' });
      s.expectRunning('changed-files.refresh');
    }));

  it('says why a reload failed, and lets it be tried again', () =>
    story((s) => {
      s.send({ _tag: 'ReloadAsked' }).resolve('reload', {
        _tag: 'ReloadFailed',
        message: 'git could not reach origin.',
      });
      expect(s.state).toEqual({
        _tag: 'ReloadFailed',
        message: 'git could not reach origin.',
      });
      s.send({ _tag: 'ReloadAsked' });
      expect(s.state).toEqual({ _tag: 'Reloading' });
    }));

  it('opens a folder’s review, and closes it', () =>
    story((s) => {
      s.send({ _tag: 'ReviewOpened', path: 'devtools' });
      expect(s.model.opened).toEqual({
        _tag: 'FolderReview',
        path: 'devtools',
        section: null,
      });
      s.send({ _tag: 'SectionChosen', path: 'devtools/a.ts' });
      expect(s.model.opened).toEqual({
        _tag: 'FolderReview',
        path: 'devtools',
        section: 'devtools/a.ts',
      });
      s.send({ _tag: 'DiffClosed' });
      expect(s.model.opened).toBeNull();
    }));

  it('keeps its rules in every Story of five steps: never closed, as a review can always be reloaded again', () => {
    expect(
      Story.explore(
        Review,
        { props: PROPS },
        {
          depth: 5,
          workers: {
            reload: [
              { _tag: 'Reloaded' },
              { _tag: 'ReloadFailed', message: 'No.' },
            ],
          },
          invariant: ({ state, model }) =>
            (state._tag !== 'ReloadFailed' || state.message !== '') &&
            (model.opened === null || model.opened.path !== undefined),
        },
      ).closed,
    ).toBe(false);
  });
});
