import { describe, expect, it } from 'vitest';

import { parentOf } from '../real/branches.js';
import {
  ancestorsOf,
  commitsIn,
  foldersOf,
  leftRightIn,
  nameStatusIn,
  numstatIn,
  hostNameIn,
  originIn,
  remoteOf,
  patchesIn,
  rawIn,
  refsIn,
  treeIn,
} from '../real/parse.js';

const sha = (letter: string) => letter.repeat(40);

describe('git output', () => {
  it('reads the host and repository of a remote, and whether ssh reaches it', () => {
    expect(remoteOf('git@github.com:pkishorez/monorepo.git')).toEqual({
      host: 'github.com',
      repository: 'pkishorez/monorepo',
      ssh: true,
    });
    expect(remoteOf('git@github-numa:numa-group/numa-web.git')).toEqual({
      host: 'github-numa',
      repository: 'numa-group/numa-web',
      ssh: true,
    });
    expect(remoteOf('https://github.com/numa/numa-web')).toEqual({
      host: 'github.com',
      repository: 'numa/numa-web',
      ssh: false,
    });
    expect(remoteOf('https://token@github.com/numa/numa-web.git/')).toEqual({
      host: 'github.com',
      repository: 'numa/numa-web',
      ssh: false,
    });
    expect(remoteOf('ssh://git@github.com:22/numa/web.git')).toEqual({
      host: 'github.com',
      repository: 'numa/web',
      ssh: true,
    });
    expect(remoteOf('/srv/git/web')).toBeNull();
  });

  it('reads the real host name an ssh alias stands for', () => {
    expect(hostNameIn('user git\nhostname github.com\nport 22\n')).toBe(
      'github.com',
    );
    expect(hostNameIn('user git\nport 22\n')).toBeNull();
  });

  it('finds the url of origin in .git/config, past other remotes', () => {
    expect(
      originIn(
        [
          '[core]',
          '\tbare = false',
          '[remote "fork"]',
          '\turl = git@github.com:me/fork.git',
          '[remote "origin"]',
          '\turl = git@github.com:pkishorez/monorepo.git',
          '\tfetch = +refs/heads/*:refs/remotes/origin/*',
        ].join('\n'),
      ),
    ).toBe('git@github.com:pkishorez/monorepo.git');
    expect(originIn('[core]\n\tbare = false\n')).toBeNull();
  });

  it('counts lines per file, a binary file as none', () => {
    expect(numstatIn('3\t1\ta.ts\0-\t-\tlogo.png\0')).toEqual(
      new Map([
        ['a.ts', { added: 3, removed: 1 }],
        ['logo.png', { added: 0, removed: 0 }],
      ]),
    );
  });

  it('reads what happened to each file and the hash of its new contents', () => {
    expect(
      rawIn(
        `:000000 100644 ${sha('0')} ${sha('a')} A\0new.ts\0:100644 100644 ${sha('b')} ${sha('c')} M\0old.ts\0:100644 000000 ${sha('d')} ${sha('0')} D\0gone.ts\0`,
      ),
    ).toEqual([
      { path: 'new.ts', status: 'added', hash: sha('a') },
      { path: 'old.ts', status: 'modified', hash: sha('c') },
      { path: 'gone.ts', status: 'deleted', hash: 'deleted' },
    ]);
    expect(nameStatusIn('M\0a.ts\0D\0b.ts\0T\0c\0')).toEqual([
      { path: 'a.ts', status: 'modified' },
      { path: 'b.ts', status: 'deleted' },
      { path: 'c', status: 'modified' },
    ]);
  });

  it('reads a tree listing as files and folders', () => {
    expect(
      treeIn(
        `100644 blob ${sha('a')}\tsrc/index.ts\x00040000 tree ${sha('b')}\tsrc/view\0`,
      ),
    ).toEqual([
      { path: 'src/index.ts', folder: false },
      { path: 'src/view', folder: true },
    ]);
  });

  it('reads branches, local and remote, leaving out the remote HEAD', () => {
    expect(
      refsIn(
        [
          `refs/heads/main\0${sha('a')}\0origin/main\x001700000000`,
          `refs/heads/feat/x\0${sha('b')}\0\x001700000100`,
          `refs/remotes/origin/HEAD\0${sha('a')}\0\x001700000000`,
          `refs/remotes/origin/main\0${sha('a')}\0\x001700000000`,
        ].join('\n'),
      ),
    ).toEqual([
      {
        name: 'main',
        remote: false,
        tip: sha('a'),
        upstream: 'origin/main',
        committedAt: 1700000000000,
      },
      {
        name: 'feat/x',
        remote: false,
        tip: sha('b'),
        upstream: null,
        committedAt: 1700000100000,
      },
      {
        name: 'origin/main',
        remote: true,
        tip: sha('a'),
        upstream: null,
        committedAt: 1700000000000,
      },
    ]);
  });

  it('reads commits, ahead and behind, and folders of paths', () => {
    expect(commitsIn(`${sha('a')}\0fix it\0Ada\x001700000000\x1e\n`)).toEqual([
      {
        sha: sha('a'),
        subject: 'fix it',
        author: 'Ada',
        committedAt: 1700000000000,
      },
    ]);
    expect(leftRightIn('4\t32\n')).toEqual({ behind: 4, ahead: 32 });
    expect(foldersOf(['a/b/c.ts', 'a/b/d.ts', 'a/e.ts', 'root.md'])).toBe(3);
    expect(ancestorsOf(['a/b/c.ts', 'a/e.ts', 'root.md'])).toEqual([
      'a',
      'a/b',
    ]);
  });
});

describe('a branch parent', () => {
  const ref = (name: string, tip: string, remote = false) => ({
    name,
    remote,
    tip,
    upstream: null,
    committedAt: 0,
  });
  const refs = [
    ref('main', 'm'),
    ref('origin/main', 'm', true),
    ref('feat/a', 'a'),
    ref('feat/b', 'b'),
    ref('twin', 'b'),
  ];

  it('is the branch whose tip is its nearest ancestor', () => {
    expect(parentOf(refs[3]!, ['b', 'b1', 'a', 'a1', 'm'], refs, 'main')).toBe(
      'feat/a',
    );
  });

  it('prefers the default branch, then a local one, when tips tie', () => {
    expect(parentOf(refs[2]!, ['a', 'a1', 'm'], refs, 'main')).toBe('main');
    expect(
      parentOf(
        refs[2]!,
        ['a', 'a1', 'm'],
        [refs[1]!, refs[0]!, refs[2]!],
        'main',
      ),
    ).toBe('main');
  });

  it('is never a branch at the same tip, so no two branches are each other’s parent', () => {
    expect(parentOf(refs[3]!, ['b', 'm'], refs, 'main')).toBe('main');
    expect(parentOf(refs[0]!, ['m'], refs, 'main')).toBeNull();
  });
});

describe('patchesIn', () => {
  it('splits a diff into one patch per file, a name with spaces included', () => {
    const one =
      'diff --git a/src/a.ts b/src/a.ts\n--- a/src/a.ts\n+++ b/src/a.ts\n@@ -1 +1 @@\n-a\n+b\n';
    const two =
      'diff --git a/docs/my notes.md b/docs/my notes.md\nnew file mode 100644\n--- /dev/null\n+++ b/docs/my notes.md\n@@ -0,0 +1 @@\n+hi\n';
    expect(patchesIn(`${one}${two}`)).toEqual([
      { path: 'src/a.ts', patch: one },
      { path: 'docs/my notes.md', patch: two },
    ]);
  });

  it('finds nothing in an empty diff', () => {
    expect(patchesIn('')).toEqual([]);
  });
});
