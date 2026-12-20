import { execFileSync } from 'node:child_process';
import {
  mkdirSync,
  mkdtempSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { NodeServices } from '@effect/platform-node';
import { Effect, Layer } from 'effect';
import { RpcTest } from 'effect/rpc';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { kabukiLive } from '../../../kabuki/index.js';
import { gitHub } from '../../../services/github/fake/index.js';
import {
  ChangesRpc,
  ProjectsRpc,
  PullRequestsRpc,
  ReviewsRpc,
  changesOf,
  sourceKeyOf,
  type PullRequest,
} from '../../contract/index.js';
import { projectsRpcLive } from '../../projects/index.js';
import { pullRequestsRpcLive } from '../../pull-requests/index.js';
import { reviewsRpcLive } from '../../reviews/index.js';
import { changesRpcLive } from '../index.js';

const pullRequest = (headOid: string): PullRequest => ({
  number: 7,
  title: 'Shop sells hats',
  author: 'ada',
  avatar: null,
  head: 'feat/hats',
  base: 'main',
  headOid,
  createdAt: 0,
  updatedAt: 0,
  draft: false,
  files: 2,
  added: 1,
  removed: 0,
  url: 'https://github.com/kestack/shop/pull/7',
  requested: true,
  assigned: false,
  mine: false,
  asked: null,
  decision: null,
  checks: null,
  progress: null,
  myReview: null,
});

describe('Changes RPC', () => {
  let place: string;
  let repo: string;
  const git = (...args: ReadonlyArray<string>) =>
    execFileSync('git', args, { cwd: repo, encoding: 'utf8' }).trim();
  const write = (path: string, text: string) => {
    mkdirSync(dirname(join(repo, path)), { recursive: true });
    writeFileSync(join(repo, path), text);
  };
  const commit = (message: string) => {
    git('add', '-A');
    git('commit', '-q', '-m', message);
    return git('rev-parse', 'HEAD');
  };

  beforeEach(() => {
    place = realpathSync(mkdtempSync(join(tmpdir(), 'changes-rpc-')));
    vi.stubEnv('XDG_DATA_HOME', join(place, 'data'));
    repo = join(place, 'shop');
    mkdirSync(repo);
    execFileSync('git', ['init', '-q', '--bare', join(place, 'origin.git')]);
    git('init', '-q', '-b', 'main');
    git('config', 'user.name', 'Ada');
    git('config', 'user.email', 'ada@kestack.dev');
    git('remote', 'add', 'origin', 'git@github.com:kestack/shop.git');
    git(
      'config',
      `url.${join(place, 'origin.git')}.insteadOf`,
      'git@github.com:kestack/shop.git',
    );
    write('src/shop.ts', 'export const shop = 1;\n');
    commit('first');
    git('push', '-q', 'origin', 'main');
    git('fetch', '-q', 'origin');
  });

  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(place, { recursive: true, force: true });
  });

  const using = (
    test: (
      client: RpcTest.RpcTestClient<typeof ChangesRpc>,
      project: string,
    ) => Effect.Effect<void, unknown>,
    readable: Parameters<typeof gitHub>[0] = {},
  ) =>
    Effect.gen(function* () {
      const projects = yield* RpcTest.makeClient(ProjectsRpc);
      const { id } = yield* projects.AddProject({ folder: repo });
      yield* test(yield* RpcTest.makeClient(ChangesRpc), id);
    }).pipe(
      Effect.provide(
        Layer.mergeAll(
          projectsRpcLive,
          changesRpcLive,
          reviewsRpcLive,
          pullRequestsRpcLive,
        ),
      ),
      Effect.provide(gitHub(readable)),
      Effect.provide(kabukiLive({ origin: 'http://devtools' })),
      Effect.provide(NodeServices.layer),
      Effect.scoped,
      Effect.runPromise,
    );

  it('lists every worktree, the ones with changes first, and reviews one', () =>
    using((client, project) =>
      Effect.gen(function* () {
        git('worktree', 'add', '-q', '-b', 'feat/a', join(place, 'a'));
        writeFileSync(join(place, 'a', 'new.ts'), 'one\ntwo\n');
        const { worktrees } = yield* client.ListUncommitted({ project });
        expect(
          worktrees.map(({ name, files, added, main }) => ({
            name,
            files,
            added,
            main,
          })),
        ).toEqual([
          { name: 'a', files: 1, added: 2, main: false },
          { name: 'shop', files: 0, added: 0, main: true },
        ]);
        const source = {
          _tag: 'Uncommitted',
          worktree: join(place, 'a'),
        } as const;
        const changed = yield* client.ListChangedFiles({ project, source });
        expect(changed).toMatchObject({
          title: 'a',
          range: 'feat/a · uncommitted',
          summary: '1 file · 1 folder',
        });
        const { patches } = yield* client.ReadDiff({
          project,
          source,
          path: 'new.ts',
        });
        expect(patches.map(({ path }) => path)).toEqual(['new.ts']);
        expect(patches[0]?.patch).toContain('+two');
        const outside = yield* Effect.flip(
          client.ListChangedFiles({
            project,
            source: { _tag: 'Uncommitted', worktree: place },
          }),
        );
        expect(outside.message).toContain('not a worktree');
      }),
    ));

  it('compares two branches, and reads a pull request from git history', () => {
    git('switch', '-q', '-c', 'feat/hats');
    write('src/hats.ts', 'export const hats = 2;\n');
    const tip = commit('hats');
    git('switch', '-q', 'main');
    return using(
      (client, project) =>
        Effect.gen(function* () {
          const compared = yield* client.ListChangedFiles({
            project,
            source: { _tag: 'Compare', base: 'main', head: 'feat/hats' },
          });
          expect(compared).toMatchObject({
            title: 'feat/hats',
            range: 'main…feat/hats',
            summary: '1 commit · 1 file',
            url: null,
            reviewer: null,
          });
          const pulled = yield* client.ListChangedFiles({
            project,
            source: { _tag: 'PullRequest', number: 7 },
          });
          expect(pulled).toMatchObject({
            title: '#7 Shop sells hats',
            range: 'main…feat/hats',
            summary: '1 commit · 1 file',
            reviewer: { mine: false, myReview: null },
          });
          expect(pulled.reviewer?.account).toBe('ada');
          expect(pulled.files.map(({ path }) => path)).toEqual(['src/hats.ts']);
          const { commits } = yield* client.ListCommits({
            project,
            branch: 'feat/hats',
          });
          expect(commits.map(({ subject }) => subject)).toEqual([
            'hats',
            'first',
          ]);
          const { branches } = yield* client.ListBranches({
            project,
            remote: false,
          });
          expect(
            branches.find(({ name }) => name === 'feat/hats'),
          ).toMatchObject({ parent: 'main', ahead: 1, behind: 0 });
        }),
      { 'kestack/shop': { account: 'ada', pullRequests: [pullRequest(tip)] } },
    );
  });

  it('reads a file as it is at the head of a pull request, a comparison and a worktree', () => {
    git('switch', '-q', '-c', 'feat/hats');
    write('src/shop.ts', 'export const shop = 2;\n');
    const tip = commit('shop two');
    write('src/shop.ts', 'export const shop = 3;\n');
    commit('shop three');
    git('switch', '-q', 'main');
    git('worktree', 'add', '-q', '-b', 'feat/b', join(place, 'b'));
    writeFileSync(
      join(place, 'b', 'src', 'shop.ts'),
      'export const shop = 4;\n',
    );
    return using(
      (client, project) =>
        Effect.gen(function* () {
          const read = (
            source: Parameters<typeof client.ReadFile>[0]['source'],
          ) => client.ReadFile({ project, source, path: 'src/shop.ts' });
          expect(yield* read({ _tag: 'PullRequest', number: 7 })).toEqual({
            _tag: 'Text',
            text: 'export const shop = 2;\n',
          });
          expect(
            yield* read({ _tag: 'Compare', base: 'main', head: 'feat/hats' }),
          ).toEqual({ _tag: 'Text', text: 'export const shop = 3;\n' });
          expect(
            yield* read({ _tag: 'Uncommitted', worktree: join(place, 'b') }),
          ).toEqual({ _tag: 'Text', text: 'export const shop = 4;\n' });
        }),
      { 'kestack/shop': { account: 'ada', pullRequests: [pullRequest(tip)] } },
    );
  });

  it('keeps what I reviewed of a pull request, and counts the files reviewed and changed since', () => {
    git('switch', '-q', '-c', 'feat/hats');
    write('src/hats.ts', 'export const hats = 2;\n');
    write('src/caps.ts', 'export const caps = 3;\n');
    const first = commit('hats');
    write('src/hats.ts', 'export const hats = 4;\n');
    const second = commit('more hats');
    git('switch', '-q', 'main');
    let pullRequests: ReadonlyArray<PullRequest> = [pullRequest(first)];
    return using(
      (client, project) =>
        Effect.gen(function* () {
          const reviews = yield* RpcTest.makeClient(ReviewsRpc);
          const listing = yield* RpcTest.makeClient(PullRequestsRpc);
          const source = { _tag: 'PullRequest', number: 7 } as const;
          const progress = () =>
            Effect.map(
              listing.ListPullRequests({ filter: 'all', project }),
              ({ projects }) => projects[0]!.pullRequests[0]!.progress,
            );
          expect(yield* progress()).toBeNull();
          const { files } = yield* client.ListChangedFiles({ project, source });
          yield* reviews.SetReviewed({
            project,
            source: sourceKeyOf(source),
            marks: Object.values(
              changesOf(files, [], ['src/hats.ts'], true),
            ).flat(),
          });
          const marked = yield* reviews.ListReviewed({
            project,
            source: sourceKeyOf(source),
          });
          expect(
            marked.map(({ value: { path, reviewed } }) => ({ path, reviewed })),
          ).toEqual([
            { path: 'src/caps.ts', reviewed: false },
            { path: 'src/hats.ts', reviewed: true },
          ]);
          expect(yield* progress()).toEqual({
            total: 2,
            reviewed: 1,
            changed: 0,
          });
          pullRequests = [pullRequest(second)];
          expect(yield* progress()).toEqual({
            total: 2,
            reviewed: 0,
            changed: 1,
          });
        }),
      {
        get 'kestack/shop'() {
          return { account: 'ada', pullRequests };
        },
      },
    );
  });

  it('refuses a project it does not keep', () =>
    using((client) =>
      Effect.gen(function* () {
        const refused = yield* Effect.flip(client.Fetch({ project: 'nope' }));
        expect(refused.message).toContain('no project nope');
      }),
    ));
});
