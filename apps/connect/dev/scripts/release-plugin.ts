import { minConnectFor } from '@kestack/connect-plugin/release-log';
import { build, connectVersion, readLog, writeLog } from './release-log.ts';

const USAGE =
  'Usage: pnpm release:plugin <name> "<what changed>" [--min-connect <version>]\n';

function stop(line: string): never {
  process.stderr.write(`${line}\n`);
  process.exit(1);
}

const args = process.argv.slice(2);
const flag = args.indexOf('--min-connect');
const asked = flag === -1 ? null : (args[flag + 1] ?? stop(USAGE));
const [name, line] = args.filter(
  (_, at) => flag === -1 || (at !== flag && at !== flag + 1),
);
if (name === undefined || line === undefined || line.trim() === '') stop(USAGE);

const log = readLog(name);
const chosen = minConnectFor({ log, asked, connect: connectVersion() });
if ('refused' in chosen) stop(chosen.refused);

const { hash, pkg } = build(name, chosen.minConnect);
if (log?.releases.some((release) => release.hash === hash))
  stop(
    `The ${name} Plugin's Package, ${hash}, is already in its Release Log: nothing changed.`,
  );
if (pkg.name !== name)
  stop(
    `The ${name} Plugin's Package says its name is ${pkg.name}: a Plugin is named for its folder.`,
  );

const release = {
  hash,
  line: line.trim(),
  minConnect: chosen.minConnect,
  about: pkg.about,
  mcp: pkg.mcp,
};
writeLog(
  log === null
    ? { name, enabledByDefault: false, releases: [release] }
    : { ...log, releases: [...log.releases, release] },
);
process.stdout.write(
  `Released the ${name} Plugin, ${hash}, for ke-connect ${chosen.minConnect} and later: ${release.line}\nCommit releases.json with the change it releases.\n`,
);
