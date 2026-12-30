import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { join, relative } from 'node:path';

const SECONDS = {
  'devtools/devtools': 35,
  'foundation/toolkits/std-toolkit': 25,
  'platform/web-platform': 31,
  'apps/connect/connect/sdk': 12,
  'foundation/kabuki': 21,
  'apps/connect/connect/server': 14,
  'foundation/toolkits/auth-toolkit': 15,
  'apps/connect/connect/ui': 18,
  'devtools/kabuki': 15,
  'apps/connect/apps/library': 10,
  'apps/connect/cloud/ui': 36,
  'foundation/toolkits/rpc-toolkit': 8,
  'apps/connect/apps/todos': 5,
  'apps/connect/launcher': 3,
  'platform/cli-platform': 3,
  'foundation/toolkits/replica-toolkit': 7,
  'foundation/toolkits/ai-toolkit': 4,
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

export function shard(names, count) {
  const shards = Array.from({ length: count }, () => ({
    seconds: 0,
    names: [],
  }));
  const seconds = (name) => SECONDS[name] ?? DEFAULT_SECONDS;
  const slowest = [...names].sort(
    (a, b) => seconds(b) - seconds(a) || a.localeCompare(b),
  );
  for (const name of slowest) {
    const least = shards.reduce((a, b) => (b.seconds < a.seconds ? b : a));
    least.seconds += seconds(name);
    least.names.push(name);
  }
  return shards.map(({ names }) => names.sort());
}

export function plan(root, env = process.env) {
  let names = workspaces(root);
  if (env.TEST_BASE) names = affected(root, names, env.TEST_BASE);
  if (!env.TEST_SHARD) return names;
  const [index, count] = env.TEST_SHARD.split('/').map(Number);
  if (!(index >= 1 && index <= count))
    throw new Error(`TEST_SHARD '${env.TEST_SHARD}' is not index/count.`);
  return shard(names, count)[index - 1];
}
