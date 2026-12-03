import { readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildPackage } from './package.js';

const USAGE = [
  'Usage: connect-plugin build [dir] [--min-connect <version>]',
  '',
  'Builds the Plugin in dir (default: the current folder) into dist/package/:',
  'server.mjs, and ui.mjs, ui.css and ui.html when it has src/ui/page.tsx,',
  'then plugin.json with the sha256 of each.',
].join('\n');

const stop = (line: string): never => {
  process.stderr.write(`${line}\n`);
  process.exit(1);
};

const args = process.argv.slice(2);
const flag = args.indexOf('--min-connect');
const minConnect = flag === -1 ? null : (args[flag + 1] ?? stop(USAGE));
const [command, dir, ...extra] = args.filter(
  (_, at) => flag === -1 || (at !== flag && at !== flag + 1),
);
if (command !== 'build' || extra.length > 0) stop(USAGE);

const root = resolve(dir ?? '.');
const built = await buildPackage({ root, minConnect }).catch((error: unknown) =>
  stop(
    `connect-plugin: ${error instanceof Error ? error.message : String(error)}`,
  ),
);

for (const specifier of built.bundled)
  process.stderr.write(
    `connect-plugin: warning: ${specifier} is bundled into ui.mjs, as it is not in SHARED_MODULES: the page carries its own copy.\n`,
  );

const kb = (file: string) =>
  `${(statSync(join(built.out, file)).size / 1024).toFixed(1)} kB`;

process.stdout.write(
  `connect-plugin: built ${built.pkg.name} into ${built.out}\n${readdirSync(
    built.out,
  )
    .sort()
    .map((file) => `  ${file}  ${kb(file)}`)
    .join('\n')}\n`,
);
