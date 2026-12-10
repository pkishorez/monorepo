import { readdirSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { buildPackage } from './package.js';

const USAGE = [
  'Usage: connect-plugin build [dir] [--min-cli <version>]',
  '',
  'build: builds the Plugin in dir (default: the current folder) into',
  'dist/package/: server.mjs, and ui.mjs and ui.css when it has',
  'src/ui/index.tsx, then plugin.json with the sha256 of each.',
].join('\n');

const stop = (line: string): never => {
  process.stderr.write(`${line}\n`);
  process.exit(1);
};

const flagged = (args: ReadonlyArray<string>, name: string) => {
  const at = args.indexOf(name);
  return {
    value: at === -1 ? null : (args[at + 1] ?? stop(USAGE)),
    rest: args.filter(
      (_, index) => at === -1 || (index !== at && index !== at + 1),
    ),
  };
};

const failed = (error: unknown) =>
  stop(
    `connect-plugin: ${error instanceof Error ? error.message : String(error)}`,
  );

const build = async (args: ReadonlyArray<string>) => {
  const { value: minCli, rest } = flagged(args, '--min-cli');
  const [dir, ...extra] = rest;
  if (extra.length > 0) stop(USAGE);
  const root = resolve(dir ?? '.');
  const built = await buildPackage({ root, minCli }).catch(failed);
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
};

const [command, ...args] = process.argv.slice(2);
if (command === 'build') await build(args);
else stop(USAGE);
