import { isDeepStrictEqual } from 'node:util';
import { refuseChangedAbout } from './about.ts';
import {
  readContracts,
  readSnapshot,
  writeSnapshot,
  writeVersions,
} from './checkout.ts';
import { productionTag, readProductionContracts } from './production.ts';
import type { Contracts } from './schema.ts';
import { nextVersionsOfAll } from './versions.ts';

const generate = async (isCheck: boolean) => {
  const tag = productionTag();
  const production = readProductionContracts(tag);
  const here = await readContracts();
  refuseChangedAbout(production, here);
  const next = nextVersionsOfAll(production, here);

  const outdated = Object.entries(next).filter(
    ([name, versions]) => !isDeepStrictEqual(here[name]!.versions, versions),
  );
  for (const [name, versions] of outdated)
    console.log(
      `${name} ${isCheck ? 'should be' : 'is now'} ${versions[0]?.version}`,
    );

  const nextContracts: Contracts = Object.fromEntries(
    Object.entries(here).map(([name, contract]) => [
      name,
      { ...contract, versions: next[name]! },
    ]),
  );
  const snapshotOutdated = !isDeepStrictEqual(readSnapshot(), nextContracts);
  if (snapshotOutdated)
    console.log(`contracts.json ${isCheck ? 'is out of date' : 'is updated'}`);

  if (production === null)
    console.log(
      `No ${tag} Git tag yet. Every contract is at its first version`,
    );
  if (!isCheck) {
    for (const [name, versions] of Object.entries(next))
      writeVersions(name, versions);
    writeSnapshot(nextContracts);
  } else if (outdated.length > 0 || snapshotOutdated) {
    throw new Error(
      'Contract versions or contracts.json do not match. Run pnpm -F @kestack/connect-contracts generate, and commit what it writes',
    );
  }

  console.log('Every contract version and contracts.json is right');
};

await generate(process.argv.includes('--check')).catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
