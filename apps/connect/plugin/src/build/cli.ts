import { readdirSync, readFileSync, statSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { devServer } from './dev.js';
import { buildPackage } from './package.js';

const USAGE = [
  'Usage: connect-plugin build [dir] [--min-connect <version>]',
  '       connect-plugin dev [dir] [--port <port>]',
  '',
  'build: builds the Plugin in dir (default: the current folder) into',
  'dist/package/: server.mjs, and ui.mjs and ui.css when it has',
  'src/ui/page.tsx, then plugin.json with the sha256 of each.',
  '',
  'dev: opens its page in fake mode, its real Plugin Server running in the',
  'tab on a few fake Computers, with no ke-connect and no Connect Cloud.',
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
  const { value: minConnect, rest } = flagged(args, '--min-connect');
  const [dir, ...extra] = rest;
  if (extra.length > 0) stop(USAGE);
  const root = resolve(dir ?? '.');
  const built = await buildPackage({ root, minConnect }).catch(failed);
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
};

const titleOf = (root: string) => {
  const { name } = JSON.parse(
    readFileSync(join(root, 'package.json'), 'utf8'),
  ) as {
    readonly name: string;
  };
  return name.replace(/^@[^/]+\/connect-plugin-/, '');
};

const dev = async (args: ReadonlyArray<string>) => {
  const { value: port, rest } = flagged(args, '--port');
  const [dir, ...extra] = rest;
  if (extra.length > 0) stop(USAGE);
  const root = resolve(dir ?? '.');
  const server = await devServer({
    root,
    title: titleOf(root),
    ...(port === null ? {} : { port: Number(port) }),
  }).catch(failed);
  server.printUrls();
};

const [command, ...args] = process.argv.slice(2);
if (command === 'build') await build(args);
else if (command === 'dev') await dev(args);
else stop(USAGE);
