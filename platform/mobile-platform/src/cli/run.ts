import { spawnSync } from 'node:child_process';
import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';
import {
  pluginPackages,
  type PluginPackageInfo,
} from '@kestack/web-platform/plugins/node';
import type { AppConfig } from '@kestack/web-platform/config';
import { copyWebsite } from '@kestack/web-platform/app/website';
import { mobileAppOf, type MobileAppConfig } from '../config/index.ts';
import { capacitorConfig, carried, WEB_DIR } from './capacitor/index.ts';
import {
  checkAndroidManifest,
  checkCapacitorDeps,
  checkIosPlist,
  collectNativeRequirements,
  NativeProjectError,
  patchAndroidManifest,
  patchIosPlist,
  stampAndroid,
  stampIos,
} from './native/index.ts';

const USAGE =
  'Usage: kestack-mobile <init [ios|android]|patch|sync> [--url <https://...>] [--dist <folder>]';

const fail = (message: string): never => {
  console.error(`kestack-mobile: ${message}`);
  process.exit(1);
};

const urlFrom = (
  args: ReadonlyArray<string>,
  shell: MobileAppConfig,
): string => {
  const at = args.indexOf('--url');
  const given = at === -1 ? process.env['SHELL_URL'] : args[at + 1];
  const url = given === undefined || given === '' ? shell.url : given;
  if (!url.startsWith('https://'))
    fail(`the apps update their website over https, not from ${url}.`);
  return url;
};

const targetsFrom = (
  args: ReadonlyArray<string>,
): ReadonlyArray<'ios' | 'android'> => {
  const positional: Array<'ios' | 'android'> = [];
  for (let i = 0; i < args.length; i++) {
    const arg = args[i]!;
    if (arg === '--url' || arg === '--dist') {
      i++;
      continue;
    }
    if (arg === 'ios' || arg === 'android') {
      if (!positional.includes(arg)) positional.push(arg);
    } else {
      fail(
        `unknown platform "${arg}". Use "ios", "android", or omit for both.`,
      );
    }
  }
  return positional.length === 0 ? ['ios', 'android'] : positional;
};

const loadShell = async (root: string): Promise<MobileAppConfig> => {
  const file = join(root, 'app.config.ts');
  if (!existsSync(file))
    fail(`no app.config.ts in ${root}. Describe the app there with defineApp.`);
  const module = (await import(pathToFileURL(file).href)) as {
    default?: AppConfig;
  };
  const app = module.default ?? fail('app.config.ts has no default export.');
  try {
    return mobileAppOf(app);
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
};

const readDirectDependencies = (root: string): ReadonlySet<string> => {
  const path = join(root, 'package.json');
  if (!existsSync(path)) return new Set();
  const manifest = JSON.parse(readFileSync(path, 'utf8')) as {
    readonly dependencies?: Readonly<Record<string, string>>;
  };
  return new Set(Object.keys(manifest.dependencies ?? {}));
};

const write = (path: string, text: string) => {
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, text);
};

const updateIfPresent = (path: string, change: (text: string) => string) => {
  if (!existsSync(path)) return false;
  const before = readFileSync(path, 'utf8');
  const after = change(before);
  if (after !== before) {
    writeFileSync(path, after);
    return true;
  }
  return false;
};

const distFrom = (args: ReadonlyArray<string>, root: string): string => {
  const at = args.indexOf('--dist');
  return join(root, at === -1 ? 'dist' : (args[at + 1] ?? 'dist'));
};

const writeCapacitorFiles = (
  root: string,
  dist: string,
  shell: MobileAppConfig,
  url: string,
  plugins: ReadonlyArray<PluginPackageInfo>,
): string => {
  let version: string;
  try {
    version = copyWebsite(dist, join(root, WEB_DIR)).version;
  } catch (error) {
    return fail(error instanceof Error ? error.message : String(error));
  }
  write(
    join(root, 'capacitor.config.json'),
    `${JSON.stringify(capacitorConfig(shell, url, carried(plugins)), null, 2)}\n`,
  );
  return version;
};

const verifyDeps = (root: string): ReadonlyArray<PluginPackageInfo> => {
  const plugins = pluginPackages(root);
  checkCapacitorDeps(readDirectDependencies(root), plugins);
  return plugins;
};

const patchProjects = (
  root: string,
  shell: MobileAppConfig,
  plugins: ReadonlyArray<PluginPackageInfo>,
): ReadonlyArray<string> => {
  const requirements = collectNativeRequirements(plugins);
  const changed: string[] = [];

  const android = join(root, 'android');
  if (existsSync(android)) {
    const gradle = join(android, 'app/build.gradle');
    if (updateIfPresent(gradle, (text) => stampAndroid(text, shell)))
      changed.push('android/app/build.gradle');
    const manifest = join(android, 'app/src/main/AndroidManifest.xml');
    if (
      updateIfPresent(manifest, (text) =>
        patchAndroidManifest(
          text,
          shell,
          requirements.androidPermissions.map((each) => each.permission),
        ),
      )
    )
      changed.push('android/app/src/main/AndroidManifest.xml');
  }

  const ios = join(root, 'ios/App');
  if (existsSync(ios)) {
    const pbxproj = join(ios, 'App.xcodeproj/project.pbxproj');
    if (updateIfPresent(pbxproj, (text) => stampIos(text, shell)))
      changed.push('ios/App/App.xcodeproj/project.pbxproj');
    const plist = join(ios, 'App/Info.plist');
    if (
      updateIfPresent(plist, (text) =>
        patchIosPlist(
          text,
          shell,
          requirements.iosPlistKeys.map((each) => each.key),
        ),
      )
    )
      changed.push('ios/App/App/Info.plist');
  }

  return changed;
};

const stampAndCheck = (
  root: string,
  shell: MobileAppConfig,
  plugins: ReadonlyArray<PluginPackageInfo>,
) => {
  const requirements = collectNativeRequirements(plugins);
  const android = join(root, 'android');
  if (existsSync(android)) {
    updateIfPresent(join(android, 'app/build.gradle'), (text) =>
      stampAndroid(text, shell),
    );
    updateIfPresent(
      join(android, 'app/src/main/AndroidManifest.xml'),
      (text) => {
        checkAndroidManifest(text, shell, requirements.androidPermissions);
        return text;
      },
    );
  }
  const ios = join(root, 'ios/App');
  if (existsSync(ios)) {
    updateIfPresent(join(ios, 'App.xcodeproj/project.pbxproj'), (text) =>
      stampIos(text, shell),
    );
    updateIfPresent(join(ios, 'App/Info.plist'), (text) => {
      checkIosPlist(text, requirements.iosPlistKeys);
      return text;
    });
  }
};

const capacitor = (root: string, capArgs: ReadonlyArray<string>) => {
  const require = createRequire(join(root, 'package.json'));
  let cli: string;
  try {
    cli = require.resolve('@capacitor/cli/bin/capacitor');
  } catch {
    return fail(
      'the app has no @capacitor/cli. Add it to its devDependencies.',
    );
  }
  const { status } = spawnSync(process.execPath, [cli, ...capArgs], {
    cwd: root,
    stdio: 'inherit',
  });
  if (status !== 0) process.exit(status ?? 1);
};

const handleNativeError = <T>(work: () => T): T => {
  try {
    return work();
  } catch (error) {
    if (error instanceof NativeProjectError) fail(error.message);
    throw error;
  }
};

const init = async (args: ReadonlyArray<string>) => {
  const root = process.cwd();
  const targets = targetsFrom(args);
  const shell = await loadShell(root);
  const url = urlFrom(args, shell);
  const plugins = handleNativeError(() => verifyDeps(root));
  writeCapacitorFiles(root, distFrom(args, root), shell, url, plugins);
  for (const target of targets) {
    if (existsSync(join(root, target))) {
      console.log(
        `kestack-mobile: ${target}/ already exists; skipping cap add.`,
      );
      continue;
    }
    capacitor(root, ['add', target]);
  }
  const changed = handleNativeError(() => patchProjects(root, shell, plugins));
  handleNativeError(() => stampAndCheck(root, shell, plugins));
  console.log(
    `kestack-mobile: initialized ${targets.join(' and ')} for ${shell.name} ${shell.mobile.build} (${url})${
      changed.length > 0 ? `; patched ${changed.join(', ')}` : ''
    }`,
  );
  capacitor(root, ['sync']);
};

const patch = async () => {
  const root = process.cwd();
  const shell = await loadShell(root);
  const plugins = pluginPackages(root);
  const changed = handleNativeError(() => patchProjects(root, shell, plugins));
  console.log(
    changed.length === 0
      ? `kestack-mobile: native projects already match ${shell.name} ${shell.mobile.build}`
      : `kestack-mobile: patched ${changed.join(', ')}`,
  );
};

const sync = async (args: ReadonlyArray<string>) => {
  const root = process.cwd();
  const shell = await loadShell(root);
  const url = urlFrom(args, shell);
  const plugins = handleNativeError(() => verifyDeps(root));
  const version = writeCapacitorFiles(
    root,
    distFrom(args, root),
    shell,
    url,
    plugins,
  );
  handleNativeError(() => stampAndCheck(root, shell, plugins));
  console.log(
    `kestack-mobile: ${shell.name} ${shell.mobile.build} carries website ${version}, updated from ${url}`,
  );
  capacitor(root, ['sync']);
};

export const run = async (args: ReadonlyArray<string>) => {
  const [command, ...rest] = args;
  if (command === 'init') await init(rest);
  else if (command === 'patch') await patch();
  else if (command === 'sync') await sync(rest);
  else fail(USAGE);
};
