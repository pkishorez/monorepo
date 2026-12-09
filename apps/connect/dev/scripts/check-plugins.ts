import { latestOf } from '@kestack/connect-plugin/version-log';
import { build, plugins, readLog } from './version-log.ts';

const problems: Array<string> = [];

for (const name of plugins()) {
  const { hash: first, pkg } = build(name);
  const { hash: again } = build(name);
  if (first !== again) {
    problems.push(
      `The ${name} Plugin builds differently each time (${first}, then ${again}): a Version could never be checked.`,
    );
    continue;
  }
  const log = readLog(name);
  if (log === null) continue;
  const latest = latestOf(log);
  if (log.name !== name)
    problems.push(
      `The ${name} Plugin's versions.json names it ${log.name}: a Version Log is named for its folder.`,
    );
  else if (latest.hash !== first)
    problems.push(
      `The ${name} Plugin's build, ${first}, is not its latest Version, ${latest.hash}: run pnpm version:plugin ${name} "<what changed>" and commit versions.json.`,
    );
  else if (pkg.name !== name)
    problems.push(
      `The ${name} Plugin's build says its name is ${pkg.name}: a Plugin is named for its folder.`,
    );
  else if (latest.about !== pkg.about || latest.mcp !== pkg.mcp)
    problems.push(
      `The ${name} Plugin's latest Version says about "${latest.about}", mcp ${latest.mcp}, but its build says about "${pkg.about}", mcp ${pkg.mcp}.`,
    );
  else process.stdout.write(`${name}: ${first} is its latest Version\n`);
}

if (problems.length > 0) {
  for (const problem of problems) process.stderr.write(`${problem}\n`);
  process.exit(1);
}
