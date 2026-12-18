import { execFileSync, spawnSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { pkg, write } from './repo.ts';

const main = fileURLToPath(new URL('../../cli/main.ts', import.meta.url));

const gitRepo = (files: Readonly<Record<string, string | object>>) => {
  const root = write({
    'pnpm-workspace.yaml': "packages:\n  - 'a'\n",
    'package.json': pkg('root'),
    ...files,
  });
  const git = (...args: string[]) =>
    execFileSync('git', args, { cwd: root, stdio: 'ignore' });
  git('init', '-q');
  git('add', '-A');
  return { root, git };
};

const lint = (cwd: string, ...flags: string[]) => {
  const { status, stdout } = spawnSync(
    process.execPath,
    [main, 'lint', ...flags],
    { cwd, encoding: 'utf8' },
  );
  return { status, stdout };
};

const bad = {
  'a/package.json': pkg('a'),
  'a/monoverse.json': {},
  'a/src/x/index.ts': "import '../y/index.ts';",
  'a/src/y/index.ts': '',
};

describe('monoverse lint', () => {
  it('prints each problem under its package, and exits 1', () => {
    const { root } = gitRepo(bad);
    expect(lint(root)).toEqual({
      status: 1,
      stdout: [
        'a',
        "  a/src/x/index.ts:1:8  '../y/index.ts' is beside or above this file, and no door lets it through. Move it below what uses it, or open a door for it in monoverse.json.",
        '',
        'monoverse: 1 problem in 1 package.',
        '',
      ].join('\n'),
    });
  });

  it('prints paths from where it runs, inside a package', () => {
    const { root } = gitRepo(bad);
    expect(lint(join(root, 'a')).stdout).toContain(
      "  src/x/index.ts:1:8  '../y/index.ts'",
    );
  });

  it('exits 0 when nothing is wrong', () => {
    const { root } = gitRepo({ ...bad, 'a/src/x/index.ts': '' });
    expect(lint(root)).toEqual({
      status: 0,
      stdout: 'monoverse: checked 1 package, no problems.\n',
    });
  });

  it('with --staged, reads what is staged, not what is on disk', () => {
    const { root, git } = gitRepo({ ...bad, 'a/src/x/index.ts': '' });
    writeFileSync(join(root, 'a/src/x/index.ts'), "import '../y/index.ts';");
    expect(lint(root, '--staged').status).toBe(0);
    git('add', '-A');
    expect(lint(root, '--staged').status).toBe(1);
  });

  it('says how to use it when asked wrong', () => {
    const { root } = gitRepo(bad);
    expect(lint(root, '--nope').status).toBe(2);
  });
});
