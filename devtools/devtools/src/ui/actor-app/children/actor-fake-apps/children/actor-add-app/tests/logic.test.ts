import { Effect } from 'effect';
import { describe, expect, it } from 'vitest';
import { Story } from '@kestack/kabuki/fake';
import { AddApp } from '../index.js';

const KESTACK = {
  id: 'kestack',
  folder: '/Users/ada/code/kestack',
  path: '~/code/kestack',
  name: 'kestack',
  found: true,
  worktrees: 2,
};

const CONNECT = {
  name: 'connect-v2',
  folder: '/Users/ada/code/trees/connect-v2',
  path: '~/code/trees/connect-v2',
  branch: 'feat/connect-v2',
  main: false,
};

const HYBRID = `${CONNECT.folder}/apps/hybrid`;

const props = { adding: null, refused: null };

type Steps = Effect.Success<ReturnType<typeof Story.make<typeof AddApp>>>;

const story = <A>(project: typeof KESTACK | null, use: (s: Steps) => A) =>
  Effect.runPromise(
    Effect.scoped(
      Effect.map(Story.make(AddApp, { input: { project }, props }), use),
    ),
  );

describe('AddApp', () => {
  it('steps from a Project to a worktree to its packages, and back', () =>
    story(null, (s) => {
      expect(s.state).toEqual({ _tag: 'Projects' });
      s.send({ _tag: 'ProjectChosen', project: { ...KESTACK, found: false } });
      expect(s.state).toEqual({ _tag: 'Projects' });
      s.send({ _tag: 'ProjectChosen', project: KESTACK });
      expect(s.state).toEqual({ _tag: 'Worktrees', project: KESTACK });
      s.send({ _tag: 'WorktreeChosen', worktree: CONNECT });
      expect(s.state).toEqual({
        _tag: 'Packages',
        project: KESTACK,
        worktree: CONNECT,
      });
      s.send({ _tag: 'WentBack', to: 'Worktrees' });
      expect(s.state._tag).toBe('Worktrees');
      s.send({ _tag: 'WentBack', to: 'Projects' });
      expect(s.state).toEqual({ _tag: 'Projects' });
    }));

  it('starts at the worktrees of the only Project, and never goes back past it', () =>
    story(KESTACK, (s) => {
      expect(s.state).toEqual({ _tag: 'Worktrees', project: KESTACK });
      s.send({ _tag: 'WentBack', to: 'Projects' });
      expect(s.state._tag).toBe('Worktrees');
    }));

  it('clears the filter in each worktree, and picks a package once', () =>
    story(KESTACK, (s) => {
      s.send({ _tag: 'FilterChanged', filter: 'hyb' }).send({
        _tag: 'WorktreeChosen',
        worktree: CONNECT,
      });
      expect(s.model.filter).toBe('');
      s.send({ _tag: 'PackageChosen', folder: HYBRID }).emitted({
        _tag: 'Picked',
        folder: HYBRID,
      });
      s.props({ adding: HYBRID, refused: null }).send({
        _tag: 'PackageChosen',
        folder: HYBRID,
      });
    }));

  it('keeps its rules in every order of steps', () => {
    for (const project of [KESTACK, null])
      expect(
        Story.explore(
          AddApp,
          { input: { project }, props },
          {
            depth: 8,
            messages: [
              { _tag: 'ProjectChosen', project: KESTACK },
              { _tag: 'WorktreeChosen', worktree: CONNECT },
              { _tag: 'WentBack', to: 'Projects' },
              { _tag: 'WentBack', to: 'Worktrees' },
              { _tag: 'FilterChanged', filter: 'hyb' },
            ],
            invariant: ({ state, model }) =>
              !(model.only && state._tag === 'Projects') &&
              (state._tag !== 'Packages' || state.project.found),
          },
        ).closed,
      ).toBe(true);
  });
});
