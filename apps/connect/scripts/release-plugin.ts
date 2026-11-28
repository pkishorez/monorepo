import { build, readLog, writeLog } from './release-log.ts';

const [name, line] = process.argv.slice(2);
if (name === undefined || line === undefined || line.trim() === '') {
  process.stderr.write('Usage: pnpm release:plugin <name> "<what changed>"\n');
  process.exit(1);
}

const hash = build(name);
const log = readLog(name);
if (log.some((release) => release.hash === hash)) {
  process.stderr.write(
    `The ${name} Plugin's build, ${hash}, is already in its Release Log: nothing changed.\n`,
  );
  process.exit(1);
}
writeLog(name, [...log, { hash, line: line.trim() }]);
process.stdout.write(
  `Released the ${name} Plugin, ${hash}: ${line.trim()}\nCommit releases.json with the change it releases.\n`,
);
