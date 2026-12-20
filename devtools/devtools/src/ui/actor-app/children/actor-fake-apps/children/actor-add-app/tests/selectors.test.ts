import { describe, expect, it } from 'vitest';
import { activeOf, backOf, chosenOf, steppedOf } from '../shared/index.js';

const KESTACK = {
  id: 'kestack',
  folder: '/Users/ada/code/kestack',
  path: '~/code/kestack',
  name: 'kestack',
  found: true,
  worktrees: 2,
};

const success = <A>(value: A) => ({
  value: { _tag: 'Success' as const, value },
});

const PROJECTS = success({
  kept: [],
  projects: [
    { ...KESTACK, id: 'lost', name: 'lost', found: false },
    KESTACK,
    { ...KESTACK, id: 'notes', name: 'notes' },
  ],
});

const WORKTREE = {
  name: 'kestack',
  folder: KESTACK.folder,
  path: KESTACK.path,
  branch: 'main',
  main: true,
};

const pkg = (name: string, fakeApp: boolean) => ({
  name,
  path: `apps/${name}`,
  folder: `${KESTACK.folder}/apps/${name}`,
  fakeApp,
});

const PACKAGES = success({
  packages: [pkg('docs', true), pkg('kabuki', false), pkg('hybrid', true)],
});

const model = (active: string | null = null, only = false) => ({
  only,
  filter: '',
  active,
});

const projects = (active: string | null = null) => ({
  model: model(active),
  state: { _tag: 'Projects' as const },
  data: { known: PROJECTS },
});

const packages = (active: string | null = null) => ({
  model: model(active),
  state: {
    _tag: 'Packages' as const,
    project: KESTACK,
    worktree: WORKTREE,
  },
  data: { packages: PACKAGES },
});

describe('AddApp keys', () => {
  it('skips a Project whose folder is gone, and wraps at either end', () => {
    expect(activeOf(projects())).toBe('kestack');
    expect(steppedOf(projects(), 1)).toBe('notes');
    expect(steppedOf(projects('notes'), 1)).toBe('kestack');
    expect(steppedOf(projects(), -1)).toBe('notes');
  });

  it('skips the packages that are not Fake Apps', () => {
    const docs = `${KESTACK.folder}/apps/docs`;
    const hybrid = `${KESTACK.folder}/apps/hybrid`;
    expect(activeOf(packages())).toBe(docs);
    expect(steppedOf(packages(), 1)).toBe(hybrid);
    expect(steppedOf(packages(hybrid), 1)).toBe(docs);
  });

  it('chooses the entry highlighted', () => {
    expect(chosenOf(projects('notes'))).toEqual({
      _tag: 'ProjectChosen',
      project: { ...KESTACK, id: 'notes', name: 'notes' },
    });
    expect(chosenOf(packages())).toEqual({
      _tag: 'PackageChosen',
      folder: `${KESTACK.folder}/apps/docs`,
    });
  });

  it('goes back one step, and never above the Project it was opened for', () => {
    expect(backOf(packages())).toEqual({ _tag: 'WentBack', to: 'Worktrees' });
    expect(backOf(projects())).toBeNull();
    const worktrees = {
      state: { _tag: 'Worktrees' as const, project: KESTACK },
    };
    expect(backOf({ ...worktrees, model: model() })).toEqual({
      _tag: 'WentBack',
      to: 'Projects',
    });
    expect(backOf({ ...worktrees, model: model(null, true) })).toBeNull();
  });
});
