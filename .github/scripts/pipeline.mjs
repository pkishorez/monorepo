import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync } from 'node:fs';
import { needsChecks } from './checks-scope.mjs';

const apps = {
  docs: ['apps/docs'],
  hybrid: ['apps/hybrid'],
  connect: ['apps/connect/deploy', 'apps/connect/dev', 'apps/connect/plugins/'],
  auth: ['apps/auth'],
};

const reaches = (path, dir) =>
  dir.endsWith('/') ? path.includes('/' + dir) : path.endsWith('/' + dir);

const run = (command, ...args) =>
  execFileSync(command, args, { encoding: 'utf8' }).trimEnd();

function lastGreen() {
  const commits = run(
    'gh',
    'run',
    'list',
    '--workflow',
    'release.yml',
    '--branch',
    'main',
    '--event',
    'push',
    '--status',
    'success',
    '--limit',
    '20',
    '--json',
    'headSha',
    '--jq',
    '.[].headSha',
  );
  for (const sha of commits.split('\n')) {
    if (!sha || sha === process.env.GITHUB_SHA) continue;
    try {
      run('git', 'merge-base', '--is-ancestor', sha, 'HEAD');
      run('git', 'cat-file', '-e', sha + ':.github/scripts/pipeline.mjs');
      return sha;
    } catch {
      continue;
    }
  }
}

function assertGreenOnMain(sha) {
  const runs = run(
    'gh',
    'run',
    'list',
    '--workflow',
    'release.yml',
    '--branch',
    'main',
    '--event',
    'push',
    '--commit',
    sha,
    '--status',
    'success',
    '--json',
    'databaseId',
    '--jq',
    'length',
  );
  if (runs === '0')
    throw new Error(
      'Only a commit whose run on main passed ships: ' +
        sha +
        ' has none. Wait for it, or fix what failed.',
    );
}

export function plan({ event, ref, payload, files, reached }) {
  const pr = event === 'pull_request';
  const manual = event === 'workflow_dispatch';
  const target = payload.inputs?.target ?? 'checks';
  const stage = pr
    ? 'pr' + payload.number
    : manual
      ? payload.inputs?.stage
      : 'staging';
  const ship = manual && target !== 'checks' && stage === 'prod';
  const needed = pr ? needsChecks(files) : !ship;
  const eligible =
    !pr ||
    (needed &&
      payload.pull_request.head.repo?.full_name ===
        payload.repository.full_name &&
      !payload.pull_request.head.ref.startsWith('changeset-release/'));
  const result = {
    needed,
    stage: manual && target === 'checks' ? '' : stage,
    shards: pr ? [1, 2] : [1, 2, 3, 4],
    preview: pr && eligible,
  };
  if (manual && target !== 'checks') {
    if (
      !(target === 'everything' || Object.hasOwn(apps, target)) ||
      !/^(prod|staging|demo|pr[1-9]\d*)$/.test(stage) ||
      (['everything', 'auth'].includes(target) &&
        !['prod', 'staging'].includes(stage)) ||
      (target === 'connect' && stage === 'demo')
    )
      throw new Error('Choose a valid app and stage.');
  }
  if (ship && ref !== 'refs/heads/main')
    throw new Error('Production requires main.');
  const all = files.some((file) =>
    [
      'package.json',
      'pnpm-lock.yaml',
      'pnpm-workspace.yaml',
      '.github/workflows/release.yml',
      '.github/actions/setup/action.yml',
      '.github/scripts/pipeline.mjs',
      '.github/scripts/preview.sh',
    ].includes(file),
  );
  for (const [name, dirs] of Object.entries(apps)) {
    const changed =
      all ||
      files.includes('.github/workflows/deploy-' + name + '.yml') ||
      reached.some((path) => dirs.some((dir) => reaches(path, dir)));
    result[name] =
      eligible &&
      (manual ? target === name || target === 'everything' : changed);
  }
  return result;
}

if (import.meta.main) {
  const env = process.env;
  const event = env.GITHUB_EVENT_NAME;
  const payload = JSON.parse(readFileSync(env.GITHUB_EVENT_PATH, 'utf8'));
  const base =
    event === 'pull_request'
      ? 'HEAD^1'
      : event === 'push'
        ? lastGreen()
        : undefined;
  const files = base
    ? run('git', 'diff', '--name-only', '--no-renames', '-z', base, 'HEAD')
        .split('\0')
        .filter(Boolean)
    : ['package.json'];
  const reached = base
    ? run(
        'pnpm',
        'ls',
        '-r',
        '--depth',
        '-1',
        '--parseable',
        '--filter',
        '...[' + run('git', 'rev-parse', base) + ']',
      ).split('\n')
    : [];
  const jobs = plan({
    event,
    ref: env.GITHUB_REF,
    payload,
    files,
    reached,
  });
  if (event === 'workflow_dispatch' && jobs.stage === 'prod')
    assertGreenOnMain(env.GITHUB_SHA);
  console.log(jobs);
  for (const [name, value] of Object.entries(jobs))
    appendFileSync(
      env.GITHUB_OUTPUT,
      name +
        '=' +
        (Array.isArray(value) ? JSON.stringify(value) : value) +
        '\n',
    );
}
