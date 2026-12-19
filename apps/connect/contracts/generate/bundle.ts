import { mkdirSync, writeFileSync } from 'node:fs';
import { readContracts } from './checkout.ts';
import { released } from './release.ts';

const DIST = new URL('../dist/', import.meta.url);
const now = new Date().toISOString();

mkdirSync(DIST, { recursive: true });
writeFileSync(
  new URL('contracts.json', DIST),
  JSON.stringify(released(await readContracts(), now)),
);
