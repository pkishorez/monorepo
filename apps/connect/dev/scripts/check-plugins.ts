import { latestOf } from '@kestack/connect-plugin/release-log';
import { build, plugins, readLog } from './release-log.ts';

const problems: Array<string> = [];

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
