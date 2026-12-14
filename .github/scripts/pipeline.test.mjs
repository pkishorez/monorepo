import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import { test } from 'node:test';
import { plan } from './pipeline.mjs';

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
};

test('preview plans only affected apps and two test groups', () => {
  assert.deepEqual(plan(pr), {
    needed: true,
    stage: 'pr168',
    preview: true,
    shards: [1, 2],
    docs: true,
    hybrid: false,
    connect: false,
    auth: false,
  });
});
test('Connect deploys when its deploy, its dev runner or a Plugin is reached', () => {
  for (const path of [
    '/repo/apps/connect/deploy',
    '/repo/apps/connect/dev',
    '/repo/apps/connect/plugins/library',
  ])
    assert.equal(plan({ ...pr, reached: [path] }).connect, true);
  assert.equal(
    plan({ ...pr, reached: ['/repo/apps/connect/shell'] }).connect,
    false,
  );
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
    assert.ok(
      !jobs.preview &&
        !jobs.docs &&
        !jobs.auth &&
        !jobs.connect &&
        !jobs.hybrid,
    );
  }
});
test('metadata-only PRs skip CI work', () => {
  const jobs = plan({ ...pr, files: ['.changeset/a.md'] });
  assert.ok(!jobs.needed && !jobs.preview && !jobs.docs);
});
test('production checks all four groups and respects the Connect switch', () => {
  const push = {
    event: 'push',
    ref: 'refs/heads/main',
    payload: {},
    files: ['pnpm-lock.yaml'],
    reached: [],
  };
  assert.deepEqual(plan(push).shards, [1, 2, 3, 4]);
  assert.equal(plan(push).connect, false);
  assert.equal(plan({ ...push, connectProd: 'on' }).connect, true);
  assert.equal(plan(push).preview, false);
});
test('dispatch defaults to checks and limits deployments to the requested target', () => {
  const manual = (target, stage, ref = 'refs/heads/topic') =>
    plan({
      ...pr,
      event: 'workflow_dispatch',
      ref,
      payload: { inputs: { target, stage } },
    });
  assert.equal(manual().docs, false);
  assert.equal(manual('docs', 'demo').docs, true);
  assert.equal(manual('hybrid', 'pr168').docs, false);
  assert.throws(() => manual('auth', 'pr168'));
  assert.throws(() => manual('docs', 'prod'));
  assert.throws(() => manual('connect', 'demo'));
  assert.throws(() => manual('docs', 'pr1\nprod'));
});

test('only a current open preview can deploy, with no production from a PR', () => {
  function allowed(state, head, stage = 'pr168') {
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
          GITHUB_EVENT_NAME: 'pull_request',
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
});
