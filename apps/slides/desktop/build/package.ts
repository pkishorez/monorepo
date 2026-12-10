// Builds ke slides.app: `pnpm package`, or `pnpm package --install` to copy it into /Applications.
//
// The app plays only built Decks and never compiles one, so it carries no Vite, React or
// three.js at runtime: its own bundled code, get-windows, and the sample Decks, built here.
// It records this checkout, so the Decks folder's ./deck shortcut runs the toolchain from it.
import { execFileSync } from 'node:child_process';
import { cpSync, readdirSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { packager } from '@electron/packager';
import { build } from 'vite';

const root = join(fileURLToPath(new URL('.', import.meta.url)), '..', '..');
const work = join(root, '.package');
const staged = join(work, 'app');
const install = process.argv.includes('--install');

const run = (command: string, args: ReadonlyArray<string>, cwd = root) =>
  execFileSync(command, args, { cwd, stdio: 'inherit' });

const step = (text: string) => console.log(`\nslides: ${text}`);

rmSync(work, { recursive: true, force: true });

step('bundling the main process and preload');
run('pnpm', ['exec', 'tsx', 'desktop/build/bundle.ts']);

step('building the Library, Control and Stage');
await build({
  configFile: join(root, 'vite.config.ts'),
  root,
  logLevel: 'warn',
  build: { outDir: join(root, '.desktop', 'ui'), emptyOutDir: true },
});

step('building the sample Decks');
run('pnpm', [
  'exec',
  'tsx',
  'decks/tool/cli.ts',
  'build',
  '--all',
  '--root',
  'decks/samples',
]);
writeFileSync(
  join(root, '.desktop', 'repo.json'),
  `${JSON.stringify({ dir: root })}\n`,
);

step('gathering what the app needs at runtime');
run('pnpm', [
  '--filter',
  'slides',
  'deploy',
  '--prod',
  '--config.node-linker=hoisted',
  '--config.inject-workspace-packages=true',
  staged,
]);
cpSync(join(root, '.desktop'), join(staged, '.desktop'), { recursive: true });
const samples = join(root, 'decks', 'samples');
cpSync(
  join(root, 'decks', 'tool', 'SKILL.md'),
  join(staged, 'decks', 'tool', 'SKILL.md'),
);
for (const entry of readdirSync(samples, { withFileTypes: true }))
  if (entry.isDirectory() && !entry.name.startsWith('_'))
    cpSync(
      join(samples, entry.name),
      join(staged, 'decks', 'samples', entry.name),
      { recursive: true },
    );

step('making ke slides.app');
const electron = createRequire(join(root, 'package.json'))(
  'electron/package.json',
) as {
  readonly version: string;
};
const [made] = await packager({
  dir: staged,
  out: join(work, 'out'),
  name: 'ke slides',
  icon: join(root, 'desktop', 'build', 'icon.icns'),
  appBundleId: 'dev.kestack.slides',
  appCategoryType: 'public.app-category.productivity',
  appVersion: '0.1.0',
  electronVersion: electron.version,
  platform: 'darwin',
  arch: process.arch === 'arm64' ? 'arm64' : 'x64',
  asar: false,
  prune: false,
  overwrite: true,
  quiet: true,
  extendInfo: {
    NSScreenCaptureUsageDescription:
      'ke slides shows the windows you pick on its Stage.',
  },
  ignore: [
    /^\/(src|desktop|tests)(\/|$)/,
    /^\/decks\/(kit|samples\/_)/,
    /^\/decks\/tool\/.*\.ts$/,
    /^\/(vite\.config|vitest\.config)\.ts$/,
    /^\/(index\.html|tsconfig\.json|monoverse\.json|pnpm-workspace\.yaml|pnpm-lock\.yaml|CONTEXT\.md|README\.md)$/,
    /\.test\.tsx?$/,
    /\.map$/,
  ],
});
const app = join(made!, 'ke slides.app');

// macOS keeps Screen Recording for a signed app by its bundle id and certificate. An ad-hoc
// signature is only a hash of the code, so every rebuild would have to be allowed again.
// SLIDES_SIGN_IDENTITY picks a certificate; otherwise the first Developer ID or Apple
// Development one in the Keychain is used, and ad-hoc only when there is none.
const identity = () => {
  const own = process.env['SLIDES_SIGN_IDENTITY'];
  if (own) return { id: own, name: own };
  const listed = execFileSync(
    'security',
    ['find-identity', '-v', '-p', 'codesigning'],
    {
      encoding: 'utf8',
    },
  );
  const found = [...listed.matchAll(/^\s*\d+\) ([0-9A-F]{40}) "(.+)"$/gm)].map(
    ([, id, name]) => ({ id: id!, name: name! }),
  );
  return (
    found.find((each) => each.name.startsWith('Developer ID Application:')) ??
    found.find((each) => each.name.startsWith('Apple Development:')) ??
    null
  );
};
const signer = identity();
step(
  signer === null
    ? 'signing it ad hoc (no certificate found, so each rebuild needs Screen Recording again)'
    : `signing it with ${signer.name.replace(/ \(.*\)$/, '')}`,
);
run('codesign', ['--force', '--deep', '--sign', signer?.id ?? '-', app]);
run('codesign', ['--verify', '--deep', '--strict', app]);

if (install) {
  const target = '/Applications/ke slides.app';
  step(`installing it as ${target}`);
  rmSync(target, { recursive: true, force: true });
  rmSync('/Applications/Slides.app', { recursive: true, force: true });
  run('ditto', [app, target]);
  console.log(`\nslides: done. Open ${target}.`);
} else
  console.log(
    `\nslides: done. Open ${app}, or run \`pnpm package --install\`.`,
  );
