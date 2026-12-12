import { execFileSync } from 'node:child_process';
import { appendFileSync } from 'node:fs';
import { relative } from 'node:path';
import { affected } from './test-plan.mjs';

export function published(root, list) {
  return list
    .filter(({ path }) => path !== root)
    .filter((workspace) => !workspace.private)
    .map(({ path }) => relative(root, path))
    .sort();
}

export function plan(root, env = process.env) {
  const list = JSON.parse(
    execFileSync('pnpm', ['list', '-r', '--depth', '-1', '--json'], {
      cwd: root,
      encoding: 'utf8',
    }),
  );
  const names = published(root, list);
  return env.PREVIEW_BASE ? affected(root, names, env.PREVIEW_BASE) : names;
}

if (import.meta.main) {
  const names = plan(process.cwd());
  console.log(`Previewing ${names.length} packages:\n  ${names.join('\n  ')}`);
  const paths = names.map((name) => `./${name}`).join(' ');
  const filters = names.map((name) => `--filter {${name}}...`).join(' ');
  appendFileSync(
    process.env.GITHUB_OUTPUT ?? '/dev/null',
    `count=${names.length}\npaths=${paths}\nfilters=${filters}\n`,
  );
}
