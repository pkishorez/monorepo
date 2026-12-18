import { parseArgs } from 'node:util';
import { readCheckout, writeLog } from './checkout.js';
import { readLive } from './live.js';
import { nextRelease } from './next.js';
import { dependsOnIn } from './parts.js';

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { why: { type: 'string' } },
});
const [name] = positionals;
const here = readCheckout();
const part = name === undefined ? undefined : here[name];

if (name === undefined || part === undefined || !values.why) {
  process.stderr.write(
    `Usage: release <${Object.keys(here).join(' | ')}> --why "The reason"\n`,
  );
  process.exit(1);
}

const live = (await readLive())[name];
const entry = nextRelease({
  live,
  contracts: part.contracts,
  dependsOn: dependsOnIn(name, here),
  why: values.why,
  date: new Date().toISOString().slice(0, 10),
});
writeLog(name, [...(live?.releases ?? []), entry]);
process.stdout.write(`${name} ${entry.version}\n`);
for (const { impact, where, what } of entry.changes)
  process.stdout.write(`  ${impact}  ${where}: ${what}\n`);
