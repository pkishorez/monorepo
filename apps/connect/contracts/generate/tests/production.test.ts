import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { captureContract } from '@kestack/rpc-toolkit/snapshot';
import { afterEach, describe, expect, it } from 'vitest';
import {
  NUMBERS_FILE,
  outdatedFiles,
  parseNumbers,
  parseRevisions,
  revisionsFile,
  SNAPSHOT_FILE,
  writeFiles,
} from '../checkout.ts';
import {
  CONTRACTS_GIT_PATH,
  fetchProductionTag,
  PRODUCTION_TAG,
  readProduction,
} from '../production.ts';
import { nextNumbers } from '../numbers.ts';
import { nextContracts } from '../revisions.ts';

const NAME = 'connect-server/for-app-server';
const APP_UI = 'connect-ui/for-app-ui';
const folders: string[] = [];

afterEach(() => {
  for (const folder of folders.splice(0))
    rmSync(folder, { recursive: true, force: true });
});

const newFolder = () => {
  const folder = mkdtempSync(join(tmpdir(), 'connect-contracts-'));
  folders.push(folder);
  return folder;
};

const gitIn =
  (cwd: string) =>
  (...args: readonly string[]) =>
    execFileSync('git', args, {
      cwd,
      env: {
        ...process.env,
        GIT_AUTHOR_NAME: 'Test',
        GIT_AUTHOR_EMAIL: 'test@kestack.dev',
        GIT_COMMITTER_NAME: 'Test',
        GIT_COMMITTER_EMAIL: 'test@kestack.dev',
      },
      stdio: 'ignore',
    });

const makeRepo = () => {
  const repo = newFolder();
  const git = gitIn(repo);
  git('init');
  const folder = join(repo, CONTRACTS_GIT_PATH);
  for (const name of [NAME, APP_UI])
    mkdirSync(join(folder, 'src', name), { recursive: true });
  const commit = () => {
    git('add', '.');
    git('commit', '--allow-empty', '-m', 'a change');
  };
  const deploy = () => git('tag', '--force', PRODUCTION_TAG);
  const revisions = () =>
    parseRevisions(readFileSync(join(folder, revisionsFile(NAME)), 'utf8'));
  const numbers = () =>
    parseNumbers(readFileSync(join(folder, NUMBERS_FILE), 'utf8')).map(
      ({ connect }) => connect,
    );
  return { repo, folder, commit, deploy, revisions, numbers };
};

const Refused = Schema.Struct({ why: Schema.String });
const Setup = Rpc.make('Setup', { success: Schema.String, error: Refused });
const Report = Rpc.make('Report', { error: Refused });
const ReportCrash = Rpc.make('ReportCrash', { error: Refused });
const Notify = Rpc.make('Notify', { error: Refused });

interface Source {
  readonly calls: readonly Rpc.Any[];
  readonly deprecated?: readonly Rpc.Any[];
}

describe('the story of a contract, in a real repository', () => {
  it('goes from added to deprecated, and is answered for ever', () => {
    const { repo, folder, commit, deploy, revisions, numbers } = makeRepo();
    const generate = ({ calls, deprecated = [] }: Source) => {
      const production = readProduction(repo);
      const contract = {
        address: '/rpc',
        calls: captureContract(RpcGroup.make(...calls)),
        deprecated: captureContract(RpcGroup.make(...deprecated)),
      };
      const contracts = nextContracts({
        production: production?.contracts ?? null,
        here: {
          [NAME]: { ...contract, revisions: readRevisionsOrNone(revisions) },
          [APP_UI]: {
            address: 'hello',
            calls: captureContract(RpcGroup.make(Setup)),
            deprecated: {},
            revisions: [],
          },
        },
      });
      const next = {
        contracts,
        numbers: nextNumbers(production?.numbers ?? [], contracts),
      };
      const outdated = outdatedFiles(next, folder);
      writeFiles(next, folder);
      commit();
      return outdated;
    };
    const summary = () =>
      revisions().map(({ revision, changes }) => ({ revision, ...changes }));

    const start = { calls: [Setup, Report] };
    generate(start);
    deploy();
    expect(generate(start)).toEqual([]);
    expect(numbers()).toEqual([1]);

    const notify = { calls: [Setup, Report, Notify] };
    expect(generate(notify)).toEqual([
      SNAPSHOT_FILE,
      NUMBERS_FILE,
      revisionsFile(NAME),
    ]);
    expect(generate(notify)).toEqual([]);
    expect(numbers()).toEqual([2, 1]);
    deploy();

    expect(() => generate({ calls: [Setup, Notify] })).toThrow(
      'Report must be answered for ever',
    );

    const deprecated = {
      calls: [Setup, Notify, ReportCrash],
      deprecated: [Report],
    };
    generate(deprecated);
    deploy();
    expect(() => generate({ calls: deprecated.calls })).toThrow(
      'Report must be answered for ever',
    );
    expect(summary()).toEqual([
      { revision: 3, added: ['ReportCrash'], deprecated: ['Report'] },
      { revision: 2, added: ['Notify'] },
      { revision: 1, added: ['Report', 'Setup'] },
    ]);
    expect(numbers()).toEqual([3, 2, 1]);
  });
});

const readRevisionsOrNone = (read: () => ReturnType<typeof parseRevisions>) => {
  try {
    return read();
  } catch {
    return [];
  }
};

describe('production', () => {
  it('is nothing before the first deploy', () => {
    expect(readProduction(makeRepo().repo)).toBeNull();
  });

  it('fails when the tag holds no contracts', () => {
    const { repo, folder, commit, deploy } = makeRepo();
    writeFileSync(join(folder, 'other.txt'), '');
    commit();
    deploy();
    expect(() => readProduction(repo)).toThrow('contracts.json is not in it');
  });

  it('fails when what the tag holds cannot be read', () => {
    const { repo, folder, commit, deploy } = makeRepo();
    writeFileSync(join(folder, SNAPSHOT_FILE), `{"${NAME}":1}`);
    commit();
    deploy();
    expect(() => readProduction(repo)).toThrow();
  });

  it('is fetched again when the tag moved', () => {
    const { repo, folder, commit, deploy } = makeRepo();
    const write = (address: string) => {
      writeFileSync(join(folder, revisionsFile(NAME)), '[]');
      writeFileSync(join(folder, NUMBERS_FILE), '[]');
      writeFileSync(
        join(folder, SNAPSHOT_FILE),
        JSON.stringify({
          [NAME]: { address, calls: {}, deprecated: {} },
        }),
      );
      commit();
      deploy();
    };
    write('/old');
    const clone = newFolder();
    gitIn(clone)('clone', repo, '.');
    write('/new');
    expect(readProduction(clone)?.contracts[NAME]?.address).toBe('/old');
    expect(fetchProductionTag(clone)).toBe(true);
    expect(readProduction(clone)?.contracts[NAME]?.address).toBe('/new');
  });
});
