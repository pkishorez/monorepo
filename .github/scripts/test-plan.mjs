import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const SECONDS = {
  'devtools/devtools': 77,
  'platform/web-platform': 60,
  'apps/connect/cloud/ui': 33,
  'devtools/kabuki': 33,
  'apps/connect/apps/library': 31,
  'foundation/toolkits/std-toolkit': 28,
  'foundation/kabuki': 24,
  'foundation/toolkits/auth-toolkit': 24,
  'apps/connect/connect/sdk': 21,
  'apps/connect/connect/server': 17,
  'apps/connect/apps/todos': 15,
  'foundation/toolkits/rpc-toolkit': 14,
  'foundation/toolkits/replica-toolkit': 13,
  'apps/slides': 6,
  'apps/connect/launcher': 5,
  'foundation/toolkits/ai-toolkit': 5,
  'foundation/web/use-gesture': 5,
  'platform/cli-platform': 5,
};
const SPLIT_BY_TEST_NAME = {
  'apps/connect/connect/ui': {
    fits: 'on a phone$',
    seconds: { fits: 140, others: 170 },
  },
};
const DEFAULT_SECONDS = 2;

const IGNORED = [/^\.changeset\//, /^[^/]+\.md$/];

const pnpm = (args, cwd) =>
  JSON.parse(execFileSync('pnpm', args, { cwd, encoding: 'utf8' }));

export function workspaces(root) {
  return pnpm(['list', '-r', '--depth', '-1', '--json'], root)
    .filter(({ path }) => path !== root)
    .filter(
      ({ path }) =>
        JSON.parse(readFileSync(join(path, 'package.json'), 'utf8')).scripts
          ?.test,
    )
    .map(({ path }) => relative(root, path))
    .sort();
}

export function affected(root, names, base) {
  let since;
  try {
    since = execFileSync('git', ['merge-base', base, 'HEAD'], {
      cwd: root,
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'ignore'],
    }).trim();
  } catch {
    console.log(`No merge base with '${base}', so testing all.`);
    return names;
  }
  const changed = execFileSync('git', ['diff', '--name-only', since, 'HEAD'], {
    cwd: root,
    encoding: 'utf8',
  })
    .split('\n')
    .filter(Boolean);
  const outside = changed.filter(
    (file) =>
      !names.some((name) => file.startsWith(`${name}/`)) &&
      !IGNORED.some((pattern) => pattern.test(file)),
  );
  if (outside.length > 0) {
    console.log(`Changed outside a workspace, so testing all:`);
    for (const file of outside) console.log(`  ${file}`);
    return names;
  }
  const reached = new Set(
    pnpm(
      ['list', '-r', '--depth', '-1', '--json', '--filter', `...[${since}]`],
      root,
    ).map(({ path }) => relative(root, path)),
  );
  return names.filter((name) => reached.has(name));
}

function runsOf(name) {
  const halves = SPLIT_BY_TEST_NAME[name];
  if (!halves) return [{ name, seconds: SECONDS[name] ?? DEFAULT_SECONDS }];
  const { fits, seconds } = halves;
  return [
    { name, seconds: seconds.fits, only: fits },
    { name, seconds: seconds.others, only: `^(?!.*${fits})` },
  ];
}

export function shard(names, count) {
  const shards = Array.from({ length: count }, () => ({
    seconds: 0,
    runs: [],
  }));
  const slowest = names
    .flatMap(runsOf)
    .sort((a, b) => b.seconds - a.seconds || a.name.localeCompare(b.name));
  for (const run of slowest) {
    const least = shards.reduce((a, b) => (b.seconds < a.seconds ? b : a));
    least.seconds += run.seconds;
    least.runs.push(run);
  }
  return shards.map(({ runs }) =>
    runs.sort((a, b) => a.name.localeCompare(b.name)),
  );
}

export const isOutdated = ({ seconds }, took) =>
  took > seconds * 2 && took > seconds + 30;

export function plan(root, env = process.env) {
  let names = workspaces(root);
  if (env.TEST_BASE) names = affected(root, names, env.TEST_BASE);
  if (!env.TEST_SHARD) return shard(names, 1)[0];
  const [index, count] = env.TEST_SHARD.split('/').map(Number);
  if (!(index >= 1 && index <= count))
    throw new Error(`TEST_SHARD '${env.TEST_SHARD}' is not index/count.`);
  return shard(names, count)[index - 1];
}
