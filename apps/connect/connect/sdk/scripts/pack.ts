import { cpSync, existsSync, readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const CONTRACTS = new URL('../../../contracts/dist/', import.meta.url);
const DIST = new URL('../dist/', import.meta.url);
const COPIED = 'connect/contracts/';

const FOLDERS = [
  'about',
  'cards',
  'connect',
  'mcp',
  'src/connect-server/for-app-server',
  'src/connect-ui/for-app-ui',
];

const SPECIFIERS = {
  '@kestack/connect-contracts/cards': './contracts/cards/index.js',
  '@kestack/connect-contracts/mcp': './contracts/mcp/index.js',
  '@kestack/connect-contracts/connect': './contracts/connect/index.js',
  '@kestack/connect-contracts/connect-server/for-app-server':
    './contracts/src/connect-server/for-app-server/index.js',
  '@kestack/connect-contracts/connect-ui/for-app-ui':
    './contracts/src/connect-ui/for-app-ui/index.js',
};

for (const folder of FOLDERS) {
  const from = new URL(`${folder}/`, CONTRACTS);
  if (!existsSync(from))
    throw new Error(
      `${fileURLToPath(from)} is missing: build @kestack/connect-contracts first`,
    );
  cpSync(from, new URL(`${COPIED}${folder}/`, DIST), {
    recursive: true,
    filter: (path) => !path.endsWith('.map'),
  });
}

cpSync(
  new URL('connect.json', CONTRACTS),
  new URL(`${COPIED}connect.json`, DIST),
);

for (const file of ['connect/index.js', 'connect/index.d.ts']) {
  const at = new URL(file, DIST);
  let text = readFileSync(at, 'utf8');
  for (const [specifier, copied] of Object.entries(SPECIFIERS)) {
    const quoted = `'${specifier}'`;
    if (!text.includes(quoted))
      throw new Error(`${file} no longer imports ${specifier}`);
    text = text.replaceAll(quoted, `'${copied}'`);
  }
  writeFileSync(at, text);
}

console.log(
  'The SDK carries its two contracts, the Connect number, the MCP route and the cards in dist/connect/contracts/',
);
