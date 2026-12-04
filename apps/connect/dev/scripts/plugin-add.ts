import { execFileSync } from 'node:child_process';
import { existsSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';

const PLUGINS = fileURLToPath(new URL('../../plugins/', import.meta.url));

const isLocal = (name: string) =>
  existsSync(join(PLUGINS, name, 'src', 'server.ts')) &&
  !existsSync(join(PLUGINS, name, 'releases.json'));

const usage = () => {
  console.error(
    [
      'Usage: pnpm -F connect-dev plugin:add <name|all> [computer]',
      '',
      'Builds apps/connect/plugins/<name> with connect-plugin build, then adds its',
      "Package to a dev:real Computer's registry (dev unless given) with",
      '`ke-connect plugin add`, where ke-connect runs it as a local Plugin.',
      '`all` is every Plugin with no releases.json.',
    ].join('\n'),
  );
  process.exit(1);
};

const [asked, computer = 'dev', ...extra] = process.argv.slice(2);
if (asked === undefined || extra.length > 0) usage();

const names =
  asked === 'all' ? readdirSync(PLUGINS).filter(isLocal).sort() : [asked!];

for (const name of names) {
  const source = join(PLUGINS, name);
  if (!existsSync(join(source, 'src', 'server.ts'))) {
    console.error(`plugin:add: there is no Plugin at ${source}`);
    process.exit(1);
  }
  execFileSync('pnpm', ['run', 'build'], { cwd: source, stdio: 'inherit' });
  execFileSync(
    'pnpm',
    [
      '--silent',
      '--filter',
      '@kestack/connect',
      'run',
      'dev:cli',
      'plugin',
      'add',
      join(source, 'dist', 'package'),
      computer,
    ],
    { stdio: 'inherit' },
  );
}
