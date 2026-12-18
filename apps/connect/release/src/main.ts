import { writeFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { isFirst } from './check.ts';
import { releasesOf } from './compare.ts';
import { contracts } from './contracts.ts';
import { readLive } from './live.ts';

const stop = (why: string): never => {
  process.stderr.write(`${why}\n`);
  process.exit(1);
};

const { positionals, values } = parseArgs({
  allowPositionals: true,
  options: { why: { type: 'string' } },
});
const name = positionals[0] ?? '';
const contract = contracts[name];
if (contract === undefined || !values.why)
  stop(
    `Usage: release <contract> --why "The reason"\n  ${Object.keys(contracts).join('\n  ')}`,
  );
else {
  const live = await readLive();
  if (live === null && !isFirst(contracts))
    stop(
      'Production could not be reached, so there is nothing to compare with',
    );
  const releases = releasesOf(live?.[name], contract, {
    why: values.why,
    date: new Date().toISOString().slice(0, 10),
  });
  writeFileSync(
    new URL(`../releases/${name}.json`, import.meta.url),
    `${JSON.stringify(releases, null, 2)}\n`,
  );
  const newest = releases.at(-1);
  process.stdout.write(
    [`${name} ${newest?.version}`, ...(newest?.changes ?? [])].join('\n  ') +
      '\n',
  );
}
