import { execFileSync } from 'node:child_process';
import { appendFileSync, readFileSync, readdirSync } from 'node:fs';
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

const isChangeset = (file) =>
  /^\.changeset\/[^/]+\.md$/.test(file) && !file.endsWith('/README.md');

export function plan({ event, payload, files, reached, changesets }) {
  const pr = event === 'pull_request';
  const manual = event === 'workflow_dispatch';
  const target = payload.inputs?.target ?? 'checks';
  const stage = pr
    ? 'pr' + payload.number
    : manual
      ? payload.inputs?.stage
      : 'staging';
  const released =
    event === 'push' && changesets.length === 0 && files.some(isChangeset);
  const needed = !pr || needsChecks(files);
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
    packages: !manual && eligible,
    ship: released ? Object.keys(apps) : [],
  };
  if (manual && target !== 'checks') {
    if (
      !Object.hasOwn(apps, target) ||
      !/^(staging|demo|pr[1-9]\d*)$/.test(stage) ||
      (target === 'auth' && stage !== 'staging') ||
      (target === 'connect' && stage === 'demo')
    )
      throw new Error('Choose a valid app and stage.');
  }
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
    result[name] = eligible && (manual ? target === name : changed);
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
    payload,
    files,
    reached,
    changesets: readdirSync('.changeset')
      .map((file) => '.changeset/' + file)
      .filter(isChangeset),
  });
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
