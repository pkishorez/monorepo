import { build, plugins, readLog } from './release-log.ts';

const problems: Array<string> = [];

for (const name of plugins()) {
  const first = build(name);
  const again = build(name);
  if (first !== again) {
    problems.push(
      `The ${name} Plugin builds differently each time (${first}, then ${again}): a Release could never be checked.`,
    );
    continue;
  }
  const latest = readLog(name).at(-1);
  if (latest === undefined)
    problems.push(
      `The ${name} Plugin has no Release: run pnpm release:plugin ${name} "<what it is>".`,
    );
  else if (latest.hash !== first)
    problems.push(
      `The ${name} Plugin's build, ${first}, is not its latest Release, ${latest.hash}: run pnpm release:plugin ${name} "<what changed>" and commit releases.json.`,
    );
  else process.stdout.write(`${name}: ${first} is its latest Release\n`);
}

if (problems.length > 0) {
  for (const problem of problems) process.stderr.write(`${problem}\n`);
  process.exit(1);
}
