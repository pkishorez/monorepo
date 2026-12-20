import { spawn } from 'node:child_process';
import { existsSync, rmSync } from 'node:fs';
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { Options as PackagerOptions } from '@electron/packager';
import type { AppConfig } from '@kestack/web-platform/config';
import { desktopAppOf, type DesktopAppConfig } from '../config/index.ts';
import { bundleDesktop, OUT_DIR, packagerOptions } from './bundle.ts';

const USAGE =
  'Usage: kestack-desktop <build|dev|package> [--url <https://...>] [--dist <folder>] [--platform <darwin|win32|linux>] [--arch <arm64|x64|universal>] [--sign]';

const fail = (message: string): never => {
  console.error(`kestack-desktop: ${message}`);
  process.exit(1);
};

const flagValue = (
  args: ReadonlyArray<string>,
  flag: string,
): string | undefined => {
  const at = args.indexOf(flag);
  if (at === -1) return undefined;
  const value = args[at + 1];
  if (value === undefined || value.startsWith('--'))
    fail(`${flag} expects a value.`);
  return value;
};

const urlFrom = (
  args: ReadonlyArray<string>,
  shell: DesktopAppConfig,
): string => {
  const given = flagValue(args, '--url') ?? process.env['SHELL_URL'];
  const url = given === undefined || given === '' ? shell.url : given;
  if (!url.startsWith('https://'))
    fail(`the desktop app updates its website over https, not from ${url}.`);
  return url;
};

const loadShell = async (root: string): Promise<DesktopAppConfig> => {
  const file = join(root, 'app.config.ts');
  if (!existsSync(file))
    fail(`no app.config.ts in ${root}. Describe the app there with defineApp.`);
  const module = (await import(pathToFileURL(file).href)) as {
    default?: AppConfig;
  };
  const app = module.default ?? fail('app.config.ts has no default export.');
  try {
    return desktopAppOf(app);
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
};

const runsFromSource = () =>
  process.execArgv.some((arg) => arg.includes('@kestack/source'));

const build = async (args: ReadonlyArray<string>) => {
  const root = process.cwd();
  const shell = await loadShell(root);
  const url = urlFrom(args, shell);
  let built: Awaited<ReturnType<typeof bundleDesktop>>;
  try {
    built = await bundleDesktop({
      root,
      shell,
      url,
      dist: join(root, flagValue(args, '--dist') ?? 'dist'),
      fromSource: runsFromSource(),
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
  console.log(
    `kestack-desktop: ${shell.name} ${shell.desktop.build} carries website ${built.website.version}, updated from ${url}, with ${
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
  const platform = flagValue(args, '--platform') as
    | PackagerOptions['platform']
    | undefined;
  const arch = flagValue(args, '--arch') as PackagerOptions['arch'] | undefined;
  const sign = args.includes('--sign');
  const electronVersion = (
    createRequire(join(root, 'package.json'))('electron/package.json') as {
      version: string;
    }
  ).version;

  let options: PackagerOptions;
  try {
    options = packagerOptions({
      root,
      shell,
      outDir,
      out,
      electronVersion,
      platform,
      arch,
      sign,
    });
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }

  const { packager } = await import('@electron/packager');
  const made = await packager(options);
  for (const path of made) console.log(`kestack-desktop: made ${path}`);
};

export const run = async (args: ReadonlyArray<string>) => {
  const [command, ...rest] = args;
  if (command === 'build') await build(rest);
  else if (command === 'dev') await dev(rest);
  else if (command === 'package') await packageApp(rest);
  else fail(USAGE);
};
