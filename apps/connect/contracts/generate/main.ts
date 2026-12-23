import { isDeepStrictEqual } from 'node:util';
import { refuseChangedAbout } from './about.ts';
import { readContracts, writeVersions } from './checkout.ts';
import { downloadContracts, productionUrl } from './production.ts';
import type { Versions } from './schema.ts';
import { nextVersionsOfAll, versionsWithoutWhy } from './versions.ts';

const withoutDates = (versions: Versions) =>
  versions.map((version) => ({ ...version, date: null }));

const generate = async (isCheck: boolean) => {
  const production = await downloadContracts(productionUrl());
  const here = await readContracts();
  refuseChangedAbout(production, here);
  const next = nextVersionsOfAll(production, here);

  const outdated = Object.entries(next).filter(
    ([name, versions]) =>
      !isDeepStrictEqual(
        withoutDates(here[name]!.versions),
        withoutDates(versions),
      ),
  );
  for (const [name, versions] of outdated)
    console.log(
      `${name} ${isCheck ? 'should be' : 'is now'} ${versions[0]?.version}`,
    );

  if (production === null)
    console.log(
      'Production did not answer. Every contract is at its first version',
    );
  if (!isCheck)
    for (const [name, versions] of Object.entries(next))
      writeVersions(name, versions);
  else if (outdated.length > 0)
    throw new Error(
      'versions.json does not match. Run pnpm -F @kestack/connect-contracts generate, and commit what it writes',
    );

  const withoutWhy = versionsWithoutWhy(next);
  if (withoutWhy.length > 0) {
    const message = `Say why in versions.json: ${withoutWhy.join(', ')}`;
    if (isCheck) throw new Error(message);
    console.log(message);
    return;
  }
  console.log('Every versions.json is right');
};

await generate(process.argv.includes('--check')).catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
