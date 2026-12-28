import { expect, it } from 'vitest';
import { crumbs, shortCrumbs } from '../crumbs.ts';

const HOME = '/Users/ada';

const labels = (path: string | null) =>
  crumbs({ top: 'Ada-Mini', path, home: HOME });

it('names the way from the home folder down', () => {
  expect(labels(`${HOME}/code/blog`)).toEqual([
    { label: 'Ada-Mini', path: '/' },
    { label: 'Home', path: HOME },
    { label: 'code', path: `${HOME}/code` },
    { label: 'blog', path: `${HOME}/code/blog` },
  ]);
});

it('names a folder outside the home folder from the top', () => {
  expect(labels('/Users/adam')).toEqual([
    { label: 'Ada-Mini', path: '/' },
    { label: 'Users', path: '/Users' },
    { label: 'adam', path: '/Users/adam' },
  ]);
});

it('says nothing until the folder is known', () => {
  expect(labels(null)).toEqual([]);
});

it('leaves out the middle of a long way, and keeps the way back up it', () => {
  const said = (path: string) =>
    shortCrumbs(labels(path)).map(({ label, isGap }) =>
      isGap ? `… (${label})` : label,
    );
  expect(said(`${HOME}/code/blog`)).toEqual([
    'Ada-Mini',
    'Home',
    'code',
    'blog',
  ]);
  expect(said(`${HOME}/code/mine/apps/blog`)).toEqual([
    'Ada-Mini',
    '… (mine)',
    'apps',
    'blog',
  ]);
});
