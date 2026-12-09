import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import type { ShellConfig } from '@kestack/web-platform/shell/config';
import {
  capacitorConfig,
  indexPage,
  offlinePage,
  WEB_DIR,
} from '../capacitor/index.ts';
import {
  checkAndroidManifest,
  checkIosPlist,
  NativeProjectError,
  stampAndroid,
  stampIos,
} from '../native/index.ts';

/*
 * `kestack-mobile sync [--url <https://...>]`, run in the app's folder:
 *
 * 1. Read    the app's `shell.config.ts`.
 * 2. Write   Capacitor's config and the shell's own pages from it. The
 *            shells load `--url`, else `SHELL_URL`, else the config's
 *            `url`: a PR's preview or a dev server for testing.
 * 3. Stamp   the config's `build` on the iOS and Android projects there
 *            are, and check each against the config.
 * 4. Sync    with Capacitor, which adds every capability's native half.
 */

const USAGE = 'Usage: kestack-mobile sync [--url <https://...>]';

const fail = (message: string): never => {
  console.error(`kestack-mobile: ${message}`);
  process.exit(1);
};

const urlFrom = (args: ReadonlyArray<string>, shell: ShellConfig): string => {
  const at = args.indexOf('--url');
  const given = at === -1 ? process.env['SHELL_URL'] : args[at + 1];
  const url = given === undefined || given === '' ? shell.url : given;
  if (!url.startsWith('https://'))
    fail(`the shells load the site over https, not ${url}.`);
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

const write = (path: string, text: string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};

/** Rewrites `path` with `change`, if the project has it. */
const update = (path: string, change: (text: string) => string) => {
  if (!existsSync(path)) return false;
  const before = readFileSync(path, 'utf8');
  const after = change(before);
  if (after !== before) writeFileSync(path, after);
  return true;
};

const stamp = (root: string, shell: ShellConfig, url: string) => {
  const android = join(root, 'android');
  if (existsSync(android)) {
    update(join(android, 'app/build.gradle'), (text) =>
      stampAndroid(text, shell),
    );
    update(join(android, 'app/src/main/AndroidManifest.xml'), (text) => {
      checkAndroidManifest(text, shell);
      return text;
    });
  }
  const ios = join(root, 'ios/App');
  if (existsSync(ios)) {
    update(join(ios, 'App.xcodeproj/project.pbxproj'), (text) =>
      stampIos(text, shell),
    );
    update(join(ios, 'App/Info.plist'), (text) => {
      checkIosPlist(text, url);
      return text;
    });
  }
};

const capacitorSync = (root: string) => {
  const require = createRequire(join(root, 'package.json'));
  let cli: string;
  try {
    cli = require.resolve('@capacitor/cli/bin/capacitor');
  } catch {
    return fail(
      'the app has no @capacitor/cli. Add it to its devDependencies.',
    );
  }
  const { status } = spawnSync(process.execPath, [cli, 'sync'], {
    cwd: root,
    stdio: 'inherit',
  });
  if (status !== 0) process.exit(status ?? 1);
};

const sync = async (args: ReadonlyArray<string>) => {
  const root = process.cwd();
  const shell = await loadShell(root);
  const url = urlFrom(args, shell);
  write(
    join(root, 'capacitor.config.json'),
    `${JSON.stringify(capacitorConfig(shell, url), null, 2)}\n`,
  );
  write(join(root, WEB_DIR, 'index.html'), indexPage(shell));
  write(join(root, WEB_DIR, 'offline.html'), offlinePage(shell, url));
  try {
    stamp(root, shell, url);
  } catch (error) {
    if (error instanceof NativeProjectError) fail(error.message);
    throw error;
  }
  console.log(`kestack-mobile: ${shell.name} ${shell.build} loads ${url}`);
  capacitorSync(root);
};

/** Runs `kestack-mobile` with its arguments. */
export const run = async (args: ReadonlyArray<string>) => {
  const [command, ...rest] = args;
  if (command === 'sync') await sync(rest);
  else fail(USAGE);
};
