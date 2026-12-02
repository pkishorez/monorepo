import { execFileSync } from 'node:child_process';
import { copyFileSync, existsSync, mkdirSync, readdirSync } from 'node:fs';
import { homedir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';

const FILES = ['manifest.json', 'plugin.mjs', 'ui.html'];

const CUSTOM = fileURLToPath(new URL('../../custom/', import.meta.url));

const DEV_DATA = fileURLToPath(new URL('../.dev/share/', import.meta.url));

const usage = () => {
  console.error(
    [
      'Usage: pnpm -F connect-dev install:custom <name|all> [--computer <name>] [--real]',
      '',
      'Builds a Custom Plugin from apps/connect/custom/<name> and copies it into a',
      "Computer's custom folder, where ke-connect finds it within a few seconds.",
      '  --computer  the Computer to install on (default: dev)',
      "  --real      a Computer of yours, in ~/.local/share, not dev:real's own folder",
    ].join('\n'),
  );
  process.exit(1);
};

const args = process.argv.slice(2);
const flag = (name: string) => {
  const at = args.indexOf(name);
  if (at === -1) return null;
  const value = args[at + 1];
  args.splice(at, 2);
  return value ?? usage();
};
const real = args.includes('--real');
if (real) args.splice(args.indexOf('--real'), 1);
const computer = flag('--computer') ?? 'dev';
const [asked] = args;
if (asked === undefined) usage();

const data = real
  ? resolve(process.env['XDG_DATA_HOME'] ?? join(homedir(), '.local', 'share'))
  : DEV_DATA;
const folder = join(data, 'kestack', 'connect', computer, 'custom');

const names =
  asked === 'all'
    ? readdirSync(CUSTOM, { withFileTypes: true })
        .filter((entry) => entry.isDirectory())
        .map((entry) => entry.name)
    : [asked!];

for (const name of names) {
  const source = join(CUSTOM, name);
  if (!existsSync(join(source, 'package.json'))) {
    console.error(`install:custom: there is no Custom Plugin at ${source}`);
    process.exit(1);
  }
  execFileSync('pnpm', ['run', 'build'], { cwd: source, stdio: 'inherit' });
  const target = join(folder, name);
  mkdirSync(target, { recursive: true });
  for (const file of FILES)
    copyFileSync(join(source, 'dist', file), join(target, file));
  console.log(`install:custom: ${name} is in ${target}`);
}
