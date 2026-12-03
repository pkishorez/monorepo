import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { latestOf } from '@kestack/connect-plugin/release-log';
import { build, plugins, readLog } from './release-log.ts';

const problems: Array<string> = [];

const FAKE = fileURLToPath(new URL('../../cloud/src/fake.ts', import.meta.url));

const faked = readFileSync(FAKE, 'utf8');

const has = (name: string, file: string) =>
  existsSync(
    fileURLToPath(
      new URL(`../../plugins/${name}/src/ui/${file}`, import.meta.url),
    ),
  );

for (const name of plugins().filter((name) => has(name, 'page.tsx')))
  if (!faked.includes(`'@kestack/connect-plugin-${name}/ui'`))
    problems.push(
      `The ${name} Plugin has a page but fake mode cannot draw it: import @kestack/connect-plugin-${name}/ui in cloud/src/fake.ts's plugin list.`,
    );

for (const name of plugins()) {
  const { hash: first, pkg } = build(name);
  const { hash: again } = build(name);
  if (first !== again) {
    problems.push(
      `The ${name} Plugin builds differently each time (${first}, then ${again}): a Release could never be checked.`,
    );
    continue;
  }
  const log = readLog(name);
  if (log === null) continue;
  const latest = latestOf(log);
  if (log.name !== name)
    problems.push(
      `The ${name} Plugin's releases.json names it ${log.name}: a Release Log is named for its folder.`,
    );
  else if (latest.hash !== first)
    problems.push(
      `The ${name} Plugin's Package, ${first}, is not its latest Release, ${latest.hash}: run pnpm release:plugin ${name} "<what changed>" and commit releases.json.`,
    );
  else if (pkg.name !== name)
    problems.push(
      `The ${name} Plugin's Package says its name is ${pkg.name}: a Plugin is named for its folder.`,
    );
  else if (latest.about !== pkg.about || latest.mcp !== pkg.mcp)
    problems.push(
      `The ${name} Plugin's latest Release says about "${latest.about}", mcp ${latest.mcp}, but its Package says about "${pkg.about}", mcp ${pkg.mcp}.`,
    );
  else process.stdout.write(`${name}: ${first} is its latest Release\n`);
}

if (problems.length > 0) {
  for (const problem of problems) process.stderr.write(`${problem}\n`);
  process.exit(1);
}
