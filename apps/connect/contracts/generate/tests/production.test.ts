import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { afterEach, expect, it } from 'vitest';
import { readContracts } from '../checkout.ts';
import {
  DEFAULT_PRODUCTION_TAG,
  readProductionContracts,
  SNAPSHOT_GIT_PATH,
} from '../production.ts';

const repos: string[] = [];

afterEach(() => {
  for (const dir of repos.splice(0))
    rmSync(dir, { recursive: true, force: true });
});

const makeRepo = () => {
  const dir = mkdtempSync(join(tmpdir(), 'connect-contracts-'));
  repos.push(dir);
  const git = (...args: string[]) =>
    execFileSync('git', args, {
      cwd: dir,
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 'Test',
        GIT_AUTHOR_EMAIL: 'test@kestack.dev',
        GIT_COMMITTER_NAME: 'Test',
        GIT_COMMITTER_EMAIL: 'test@kestack.dev',
      },
      stdio: 'ignore',
    });
  git('init');
  return { dir, git };
};

it('is read from the production Git tag', async () => {
  const { dir, git } = makeRepo();
  const contracts = await readContracts();
  const file = join(dir, SNAPSHOT_GIT_PATH);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, JSON.stringify(contracts, null, 2));
  git('add', '.');
  git('commit', '-m', 'release');
  git('tag', DEFAULT_PRODUCTION_TAG);

  const live = readProductionContracts(DEFAULT_PRODUCTION_TAG, { cwd: dir });
  expect(live).toEqual(contracts);
  expect(Object.keys(live!['cloud-server/for-launcher']!.versions[0]!)).toEqual(
    ['version', 'changes', 'breaks'],
  );
});

it('is null when the production Git tag does not exist yet', () => {
  const { dir } = makeRepo();
  expect(
    readProductionContracts(DEFAULT_PRODUCTION_TAG, { cwd: dir }),
  ).toBeNull();
});

it('fails when the tag holds an unreadable snapshot', () => {
  const { dir, git } = makeRepo();
  const file = join(dir, SNAPSHOT_GIT_PATH);
  mkdirSync(dirname(file), { recursive: true });
  writeFileSync(file, '{"cloud-server/for-launcher":1}');
  git('add', '.');
  git('commit', '-m', 'corrupt');
  git('tag', DEFAULT_PRODUCTION_TAG);

  expect(() =>
    readProductionContracts(DEFAULT_PRODUCTION_TAG, { cwd: dir }),
  ).toThrow();
});
