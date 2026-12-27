import { refuseChangedAbout } from './about.ts';
import { outdatedFiles, readContracts, writeFiles } from './checkout.ts';
import {
  fetchProductionTag,
  PRODUCTION_TAG,
  readProduction,
} from './production.ts';
import { nextNumbers } from './numbers.ts';
import { nextContracts } from './revisions.ts';

const isCheck = process.argv.includes('--check');

const generate = async () => {
  const isFetched = fetchProductionTag();
  const production = readProduction();
  if (production === null)
    console.log(
      `No ${PRODUCTION_TAG} Git tag yet, so every contract is at its first revision`,
    );
  else if (!isFetched)
    console.log(
      `Could not fetch ${PRODUCTION_TAG}, so this compares with the one already here`,
    );

  const here = await readContracts();
  refuseChangedAbout(production?.contracts ?? null, here);
  const contracts = nextContracts({
    production: production?.contracts ?? null,
    here,
  });
  const next = {
    contracts,
    numbers: nextNumbers(production?.numbers ?? [], contracts),
  };

  const outdated = outdatedFiles(next);
  if (isCheck && outdated.length > 0)
    throw new Error(
      `Out of date: ${outdated.join(', ')}. Run pnpm -F @kestack/connect-contracts generate, and commit what it writes`,
    );
  if (!isCheck) writeFiles(next);
  for (const file of outdated) console.log(`Wrote ${file}`);
  console.log('Every contract is right');
};

await generate().catch((error: Error) => {
  console.error(error.message);
  process.exitCode = 1;
});
