import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { plan as planned } from './pipeline.mjs';

const plan = (input) => planned({ paused: false, ...input });

const repo = { full_name: 'org/repo' };
const pr = {
  event: 'pull_request',
  payload: {
    number: 168,
    repository: repo,
    pull_request: { head: { repo, ref: 'feature' } },
  },
  files: ['apps/docs/src/file.ts'],
  reached: ['/repo/apps/docs'],
  changesets: ['.changeset/docs.md'],
};

test('preview plans only affected apps and two test groups', () => {
  assert.deepEqual(plan(pr), {
    needed: true,
    stage: 'pr168',
    packages: true,
    ship: [],
    shards: [1, 2],
    docs: true,
    hybrid: false,
    auth: false,
  });
});
test('forks and release PRs run checks without previews or credentials', () => {
  for (const head of [
    { repo: { full_name: 'fork/repo' }, ref: 'feature' },
    { repo, ref: 'changeset-release/main' },
  ]) {
    const jobs = plan({
      ...pr,
      payload: { ...pr.payload, pull_request: { head } },
      files: ['pnpm-lock.yaml'],
    });
    assert.ok(jobs.needed);
    assert.ok(!jobs.packages && !jobs.docs && !jobs.auth && !jobs.hybrid);
  }
});
test('metadata-only PRs skip CI work', () => {
  const jobs = plan({ ...pr, files: ['.changeset/a.md'] });
  assert.ok(!jobs.needed && !jobs.packages && !jobs.docs);
});
const main = {
  event: 'push',
  payload: {},
  files: ['pnpm-lock.yaml', '.changeset/docs.md'],
  reached: [],
  changesets: ['.changeset/docs.md'],
};
test('a push to main runs every check and deploys staging, never production', () => {
  const push = plan(main);
  assert.deepEqual(push, {
    needed: true,
    stage: 'staging',
    packages: true,
    ship: [],
    shards: [1, 2, 3, 4],
    docs: true,
    hybrid: true,
    auth: true,
  });
});
test('merging the release pull request ships every app', () => {
  const every = ['docs', 'hybrid', 'auth'];
  const release = plan({ ...main, changesets: [] });
  assert.equal(release.stage, 'staging');
  assert.equal(release.needed, true);
  assert.deepEqual(release.ship, every);
  const later = { ...main, files: ['README.md'], changesets: [] };
  assert.deepEqual(plan(later).ship, []);
});
test('dispatch defaults to checks and limits deployments to the requested target', () => {
  const manual = (target, stage) =>
    plan({
      ...pr,
      event: 'workflow_dispatch',
      payload: { inputs: { target, stage } },
    });
  assert.equal(manual().docs, false);
  assert.equal(manual('docs', 'demo').docs, true);
  assert.equal(manual('hybrid', 'pr168').docs, false);
  assert.throws(() => manual('auth', 'pr168'));
  assert.throws(() => manual('docs', 'prod'));
  assert.throws(() => manual('connect', 'staging'));
  assert.throws(() => manual('docs', 'pr1\nprod'));
  assert.equal(manual('auth', 'staging').auth, true);
});

test('while paused, checks run but nothing deploys or publishes by itself', () => {
  for (const input of [pr, main, { ...main, changesets: [] }]) {
    const jobs = plan({ ...input, paused: true });
    assert.ok(jobs.needed);
    assert.equal(jobs.packages, false);
    assert.deepEqual(jobs.ship, []);
    for (const app of ['docs', 'hybrid', 'auth'])
      assert.equal(jobs[app], false);
  }
  const manual = plan({
    ...pr,
    event: 'workflow_dispatch',
    payload: { inputs: { target: 'docs', stage: 'staging' } },
    paused: true,
  });
  assert.equal(manual.docs, true);
});

test('only a current open preview can deploy, with no production from a PR', () => {
  function allowed(state, head, stage = 'pr168', event = 'pull_request') {
    const { status } = spawnSync(
      'bash',
      [
        '-c',
        `
      gh() {
        if [[ "$2" == -X ]]; then return 0; fi
        printf '%s\\n' "$RESPONSE"
      }
      source .github/scripts/preview.sh docs
    `,
      ],
      {
        env: {
          PATH: process.env.PATH,
          GITHUB_EVENT_NAME: event,
          GITHUB_REF: 'refs/pull/168/merge',
          GITHUB_REPOSITORY: 'org/repo',
          STAGE: stage,
          HEAD_SHA: 'current',
          RESPONSE: JSON.stringify({ state, head: { sha: head } }),
        },
      },
    );
    return status === 0;
  }
  assert.ok(allowed('open', 'current'));
  assert.ok(!allowed('closed', 'current'));
  assert.ok(!allowed('open', 'newer'));
  assert.ok(!allowed('open', 'current', 'prod'));
  assert.ok(!allowed('open', 'current', 'staging'));
  assert.ok(allowed('open', 'current', 'staging', 'workflow_dispatch'));
  assert.ok(!allowed('open', 'current', 'prod', 'workflow_dispatch'));
});
