import { describe, expect, it } from 'vitest';
import type { Branches, HarnessCard } from '@kestack/connect-plugin-code/api';
import { fitChoice } from '../../../logic/shared/index.ts';
import {
  confirmOf,
  shortPathOf,
  switchBlockOf,
  whereOf,
  type WhereDraft,
} from '../logic/shared/index.ts';

type Git = Extract<Branches, { readonly _tag: 'Git' }>;

const GIT: Git = {
  _tag: 'Git',
  home: '/home/ada',
  current: 'main',
  empty: false,
  changed: false,
  running: [],
  idle: ['s1'],
  branches: [
    { name: 'main', remote: false, worktree: null, sessions: ['s1'] },
    {
      name: 'login',
      remote: false,
      worktree: '/home/ada/.code/worktrees/p/login',
      sessions: [],
    },
    { name: 'fix', remote: false, worktree: null, sessions: [] },
  ],
};

const HERE: WhereDraft = {
  kind: 'here',
  branch: null,
  switching: false,
  name: '',
  base: null,
  worktree: true,
};

const card = (harness: HarnessCard['harness']): HarnessCard => ({
  harness,
  found: { _tag: 'Ready', version: null },
  enabled: true,
  models: [
    { id: 'default', name: 'Default', autoMode: true },
    { id: `${harness}-big`, name: 'Big', autoMode: true },
  ],
});

describe('the Where picked', () => {
  it('is the main folder by default, and on a branch in its worktree or a new one', () => {
    expect(whereOf(HERE, GIT)).toEqual({ _tag: 'Here' });
    expect(whereOf({ ...HERE, kind: 'branch', branch: 'main' }, GIT)).toEqual({
      _tag: 'Here',
    });
    expect(whereOf({ ...HERE, kind: 'branch', branch: 'fix' }, GIT)).toEqual({
      _tag: 'Branch',
      branch: 'fix',
      worktree: true,
    });
    expect(whereOf({ ...HERE, kind: 'branch' }, GIT)).toBeNull();
  });

  it('names a new branch from the title when its name is left empty, from the current branch by default', () => {
    expect(whereOf({ ...HERE, kind: 'new', name: '  ' }, GIT)).toEqual({
      _tag: 'NewBranch',
      name: null,
      base: 'main',
      worktree: true,
    });
  });

  it('asks first only when the main folder switches with idle Sessions there', () => {
    const switching = {
      ...HERE,
      kind: 'branch',
      branch: 'fix',
      switching: true,
    } as const;
    expect(confirmOf(switching, GIT)).toEqual({
      branch: 'fix',
      sessions: ['s1'],
    });
    expect(confirmOf({ ...switching, switching: false }, GIT)).toBeNull();
    expect(confirmOf({ ...switching, branch: 'login' }, GIT)).toBeNull();
    expect(confirmOf(switching, { ...GIT, idle: [] })).toBeNull();
  });

  it('blocks switching while a Session runs there or with uncommitted changes', () => {
    expect(switchBlockOf(GIT)).toBeNull();
    expect(switchBlockOf({ ...GIT, changed: true })).toMatch(/uncommitted/);
    expect(switchBlockOf({ ...GIT, running: ['s2'] })).toMatch(/running/);
  });

  it('writes a path under home with ~', () => {
    expect(shortPathOf('/home/ada/.code/w', '/home/ada')).toBe('~/.code/w');
    expect(shortPathOf('/srv/w', '/home/ada')).toBe('/srv/w');
  });
});

describe('the choice of harness, model, effort and permission', () => {
  it('keeps what fits an enabled harness and falls back for the rest', () => {
    const cards = [card('claude'), card('antigravity')];
    expect(fitChoice(null, cards)).toEqual({
      harness: 'claude',
      model: 'default',
      effort: null,
      permission: 'auto',
    });
    expect(
      fitChoice(
        {
          harness: 'antigravity',
          model: 'antigravity-big',
          effort: 'max',
          permission: 'full',
        },
        cards,
      ),
    ).toEqual({
      harness: 'antigravity',
      model: 'antigravity-big',
      effort: null,
      permission: 'auto',
    });
    expect(
      fitChoice(
        { harness: 'codex', model: 'x', effort: 'high', permission: 'ask' },
        cards,
      ),
    ).toEqual({
      harness: 'claude',
      model: 'default',
      effort: 'high',
      permission: 'ask',
    });
    expect(fitChoice(null, [])).toBeNull();
  });
});
