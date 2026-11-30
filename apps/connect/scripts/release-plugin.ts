import { minConnectFor } from '@kestack/connect/release-log';
import {
  build,
  connectVersion,
  describe,
  readLog,
  writeLog,
} from './release-log.ts';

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

const hash = build(name);
if (log?.releases.some((release) => release.hash === hash))
  stop(
    `The ${name} Plugin's build, ${hash}, is already in its Release Log: nothing changed.`,
  );
const described = describe(name);
if (described.name !== name)
  stop(
    `The ${name} Plugin's build says its name is ${described.name}: a Plugin is named for its folder.`,
  );

const release = {
  hash,
  line: line.trim(),
  minConnect: chosen.minConnect,
  about: described.about,
  mcp: described.mcp,
};
writeLog(
  log === null
    ? { name, enabledByDefault: false, releases: [release] }
    : { ...log, releases: [...log.releases, release] },
);
process.stdout.write(
  `Released the ${name} Plugin, ${hash}, for ke-connect ${chosen.minConnect} and later: ${release.line}\nCommit releases.json with the change it releases.\n`,
);
