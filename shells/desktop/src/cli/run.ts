import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ShellConfig } from '@kestack/web-platform/shell/config';
import { bundleDesktop, OUT_DIR } from './bundle.ts';

/*
 * `kestack-desktop <command> [--url <https://...>]`, run in the app's
 * folder:
 *
 * - `build`    bundle the desktop app into `.shell/desktop`;
 * - `dev`      build it, then run it with Electron;
 * - `package`  build it, then make the app a person installs (a `.app`
 *              on macOS) in `.shell/desktop-app`, registered for the
 *              shell's scheme so the system browser's sign-in comes back.
 *
 * The app loads `--url`, else `SHELL_URL`, else the config's `url`.
 */

const USAGE =
  'Usage: kestack-desktop <build|dev|package> [--url <https://...>]';

const fail = (message: string): never => {
  console.error(`kestack-desktop: ${message}`);
  process.exit(1);
};

const urlFrom = (args: ReadonlyArray<string>, shell: ShellConfig): string => {
  const at = args.indexOf('--url');
  const given = at === -1 ? process.env['SHELL_URL'] : args[at + 1];
  const url = given === undefined || given === '' ? shell.url : given;
  if (!url.startsWith('https://'))
    fail(`the desktop app loads the site over https, not ${url}.`);
  return url;
};

const loadShell = async (root: string): Promise<ShellConfig> => {
  const file = join(root, 'shell.config.ts');
  if (!existsSync(file))
    fail(
      `no shell.config.ts in ${root}. Describe the app's shells there with defineShell.`,
    );
  const module = (await import(pathToFileURL(file).href)) as {
    default?: ShellConfig;
  };
  return module.default ?? fail('shell.config.ts has no default export.');
};

/** Whether this CLI reads workspace packages from source, as it does in the kestack monorepo. */
const fromSource = () =>
  process.execArgv.some((arg) => arg.includes('@kestack/source'));

const build = async (args: ReadonlyArray<string>) => {
  const root = process.cwd();
  const shell = await loadShell(root);
  const url = urlFrom(args, shell);
  const built = await bundleDesktop({ root, shell, url, source: fromSource() });
  console.log(
    `kestack-desktop: ${shell.name} ${shell.build} loads ${url}, with ${
      built.halves.length === 0 ? 'no desktop plugins' : built.halves.join(', ')
    }`,
  );
  return { root, shell, ...built };
};

const electronOf = (root: string): string => {
  try {
    return createRequire(join(root, 'package.json'))('electron') as string;
  } catch {
    return fail('the app has no electron. Add it to its devDependencies.');
  }
};

const dev = async (args: ReadonlyArray<string>) => {
  const { root, outDir } = await build(args);
  const child = spawn(electronOf(root), [outDir], { stdio: 'inherit' });
  child.on('exit', (code) => process.exit(code ?? 0));
};

const packageApp = async (args: ReadonlyArray<string>) => {
  const { root, shell, outDir } = await build(args);
  const out = join(root, `${OUT_DIR}-app`);
  rmSync(out, { recursive: true, force: true });
  const { packager } = await import('@electron/packager');
  const [made] = await packager({
    dir: outDir,
    out,
    name: shell.name,
    appBundleId: shell.id,
    appVersion: `1.0.${shell.build}`,
    buildVersion: String(shell.build),
    electronVersion: (
      createRequire(join(root, 'package.json'))('electron/package.json') as {
        version: string;
      }
    ).version,
    protocols: [{ name: shell.name, schemes: [shell.id] }],
    overwrite: true,
    asar: true,
    quiet: true,
  });
  console.log(`kestack-desktop: made ${made}`);
};

/** Runs `kestack-desktop` with its arguments. */
export const run = async (args: ReadonlyArray<string>) => {
  const [command, ...rest] = args;
  if (command === 'build') await build(rest);
  else if (command === 'dev') await dev(rest);
  else if (command === 'package') await packageApp(rest);
  else fail(USAGE);
};
