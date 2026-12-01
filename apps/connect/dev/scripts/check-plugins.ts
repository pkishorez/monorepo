import { existsSync, readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { latestOf } from '@kestack/connect/release-log';
import { build, describe, plugins, readLog } from './release-log.ts';

const problems: Array<string> = [];

const LIST = fileURLToPath(
  new URL('../../cloud/src/app/logic/shared/plugins.ts', import.meta.url),
);

const listed = readFileSync(LIST, 'utf8');

const hasUi = (name: string) =>
  existsSync(
    fileURLToPath(
      new URL(`../../plugins/${name}/src/ui/index.ts`, import.meta.url),
    ),
  );

for (const name of plugins().filter(hasUi))
  if (!listed.includes(`'@kestack/connect-plugin-${name}/ui'`))
    problems.push(
      `The ${name} Plugin has screens but the App does not list it: import @kestack/connect-plugin-${name}/ui in cloud/src/app/logic/shared/plugins.ts and add it to plugins.`,
    );

for (const name of plugins()) {
  const first = build(name);
  const again = build(name);
  if (first !== again) {
    problems.push(
      `The ${name} Plugin builds differently each time (${first}, then ${again}): a Release could never be checked.`,
    );
    continue;
  }
  const log = readLog(name);
  if (log === null) {
    problems.push(
      `The ${name} Plugin has no Release Log: run pnpm release:plugin ${name} "<what it is>".`,
    );
    continue;
  }
  const latest = latestOf(log);
  const described = describe(name);
  if (log.name !== name)
    problems.push(
      `The ${name} Plugin's releases.json names it ${log.name}: a Release Log is named for its folder.`,
    );
  else if (latest.hash !== first)
    problems.push(
      `The ${name} Plugin's build, ${first}, is not its latest Release, ${latest.hash}: run pnpm release:plugin ${name} "<what changed>" and commit releases.json.`,
    );
  else if (described.name !== name)
    problems.push(
      `The ${name} Plugin's build says its name is ${described.name}: a Plugin is named for its folder.`,
    );
  else if (latest.about !== described.about || latest.mcp !== described.mcp)
    problems.push(
      `The ${name} Plugin's latest Release says about "${latest.about}", mcp ${latest.mcp}, but its build says about "${described.about}", mcp ${described.mcp}.`,
    );
  else process.stdout.write(`${name}: ${first} is its latest Release\n`);
}

if (problems.length > 0) {
  for (const problem of problems) process.stderr.write(`${problem}\n`);
  process.exit(1);
}
