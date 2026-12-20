import { execFileSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, realpathSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeServices } from '@effect/platform-node';
import { Effect, Layer } from 'effect';
import { RpcTest } from 'effect/rpc';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

import { kabukiLive } from '../../../kabuki/index.js';
import { gitHub } from '../../../services/github/fake/index.js';
import {
  ProjectsRpc,
  PullRequestsRpc,
  type PullRequest,
} from '../../contract/index.js';
import { projectsRpcLive } from '../../projects/index.js';
import { pullRequestsRpcLive } from '../index.js';

const pullRequest = (
  number: number,
  how: Partial<PullRequest> = {},
): PullRequest => ({
  number,
  title: `PR ${number}`,
  author: 'someone',
  avatar: null,
  head: `feat/${number}`,
  base: 'main',
  headOid: 'a'.repeat(40),
  createdAt: number,
  updatedAt: number,
  draft: false,
  files: 1,
  added: 1,
  removed: 0,
  url: `https://github.com/kestack/shop/pull/${number}`,
  requested: false,
  assigned: false,
  mine: false,
  asked: null,
  decision: null,
  checks: null,
  progress: null,
  myReview: null,
  ...how,
});

describe('Pull requests RPC', () => {
  let place: string;
  const repository = (name: string, url: string | null) => {
    const folder = join(place, name);
    mkdirSync(folder);
    execFileSync('git', ['init', '-q', '-b', 'main'], { cwd: folder });
    if (url !== null)
      execFileSync('git', ['remote', 'add', 'origin', url], { cwd: folder });
    return folder;
  };

  beforeEach(() => {
    place = realpathSync(mkdtempSync(join(tmpdir(), 'pull-requests-rpc-')));
    vi.stubEnv('XDG_DATA_HOME', join(place, 'data'));
  });
  afterEach(() => {
    vi.unstubAllEnvs();
    rmSync(place, { recursive: true, force: true });
  });

  it('lists each project’s pull requests with the account that read them, or why it could not', () =>
    Effect.gen(function* () {
      const projects = yield* RpcTest.makeClient(ProjectsRpc);
      for (const folder of [
        repository('shop', 'git@github.com:kestack/shop.git'),
        repository('secret', 'https://github.com/kestack/secret.git'),
        repository('local', null),
      ])
        yield* projects.AddProject({ folder });
      const client = yield* RpcTest.makeClient(PullRequestsRpc);
      const waiting = yield* client.ListPullRequests({ filter: 'waiting' });
      const byName = new Map(waiting.projects.map((one) => [one.name, one]));
      expect(byName.get('shop')).toMatchObject({
        account: 'pkishorez',
        message: null,
      });
      expect(
        byName.get('shop')!.pullRequests.map(({ number }) => number),
      ).toEqual([3, 1]);
      expect(byName.get('secret')).toMatchObject({
        account: null,
        pullRequests: [],
      });
      expect(byName.get('secret')!.message).toContain('gh auth login');
      expect(byName.get('local')!.message).toContain('no origin on GitHub');
      const mine = yield* client.ListPullRequests({
        filter: 'mine',
        project: 'shop',
      });
      expect(mine.projects).toHaveLength(1);
      expect(
        mine.projects[0]!.pullRequests.map(({ number }) => number),
      ).toEqual([2]);
    }).pipe(
      Effect.provide(Layer.merge(projectsRpcLive, pullRequestsRpcLive)),
      Effect.provide(
        gitHub({
          'kestack/shop': {
            account: 'pkishorez',
            pullRequests: [
              pullRequest(3, { requested: true }),
              pullRequest(2, { mine: true }),
              pullRequest(1, { assigned: true }),
            ],
          },
        }),
      ),
      Effect.provide(kabukiLive({ origin: 'http://devtools' })),
      Effect.provide(NodeServices.layer),
      Effect.scoped,
      Effect.runPromise,
    ));

  it('sends a review to the pull request of a project, or says why it could not', () =>
    Effect.gen(function* () {
      const projects = yield* RpcTest.makeClient(ProjectsRpc);
      yield* projects.AddProject({
        folder: repository('shop', 'git@github.com:kestack/shop.git'),
      });
      yield* projects.AddProject({ folder: repository('local', null) });
      const client = yield* RpcTest.makeClient(PullRequestsRpc);
      const before = Date.now();
      const sent = yield* client.SubmitReview({
        project: 'shop',
        number: 3,
        verdict: 'changes-requested',
        body: 'Fix the picker.',
      });
      expect(sent.verdict).toBe('changes-requested');
      expect(sent.at).toBeGreaterThanOrEqual(before);
      const refused = (project: string, number: number) =>
        Effect.flip(
          client.SubmitReview({
            project,
            number,
            verdict: 'approved',
            body: '',
          }),
        );
      expect((yield* refused('shop', 99))._tag).toBe('ReviewRefused');
      expect((yield* refused('local', 3)).message).toContain(
        'no origin on GitHub',
      );
      expect((yield* refused('gone', 3)).message).toContain('no project gone');
    }).pipe(
      Effect.provide(Layer.merge(projectsRpcLive, pullRequestsRpcLive)),
      Effect.provide(
        gitHub({
          'kestack/shop': {
            account: 'pkishorez',
            pullRequests: [pullRequest(3)],
          },
        }),
      ),
      Effect.provide(kabukiLive({ origin: 'http://devtools' })),
      Effect.provide(NodeServices.layer),
      Effect.scoped,
      Effect.runPromise,
    ));
});
