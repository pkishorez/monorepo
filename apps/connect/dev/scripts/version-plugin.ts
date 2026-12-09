import { minCliFor } from '@kestack/connect-plugin/version-log';
import { build, cliVersion, readLog, writeLog } from './version-log.ts';

const USAGE =
  'Usage: pnpm version:plugin <name> "<what changed>" [--min-cli <version>]\n';

function stop(line: string): never {
  process.stderr.write(`${line}\n`);
  process.exit(1);
}

const args = process.argv.slice(2);
const flag = args.indexOf('--min-cli');
const asked = flag === -1 ? null : (args[flag + 1] ?? stop(USAGE));
const [name, line] = args.filter(
  (_, at) => flag === -1 || (at !== flag && at !== flag + 1),
);
if (name === undefined || line === undefined || line.trim() === '') stop(USAGE);

const log = readLog(name);
const chosen = minCliFor({ log, asked, cli: cliVersion() });
if ('refused' in chosen) stop(chosen.refused);

const { hash, pkg } = build(name, chosen.minCli);
if (log?.versions.some((version) => version.hash === hash))
  stop(
    `The ${name} Plugin's build, ${hash}, is already in its Version Log: nothing changed.`,
  );
if (pkg.name !== name)
  stop(
    `The ${name} Plugin's build says its name is ${pkg.name}: a Plugin is named for its folder.`,
  );

const version = {
  hash,
  line: line.trim(),
  minCli: chosen.minCli,
  about: pkg.about,
  mcp: pkg.mcp,
};
writeLog(
  log === null
    ? { name, enabledByDefault: false, versions: [version] }
    : { ...log, versions: [...log.versions, version] },
);
process.stdout.write(
  `Added a Version of the ${name} Plugin, ${hash}, for CLI ${chosen.minCli} and later: ${version.line}\nCommit versions.json with the change it adds.\n`,
);
