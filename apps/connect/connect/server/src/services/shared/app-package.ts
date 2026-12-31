import { existsSync, readFileSync } from 'node:fs';
import { delimiter, dirname, join } from 'node:path';
import { Option, Schema } from 'effect';
import { AppPackage } from '@kestack/connect-contracts/connect';

const SDK = '@kestack/connect-sdk';
const OUTPUT = 'dist';
const MANAGERS = ['pnpm', 'yarn', 'bun', 'npm'] as const;

const LOCKFILES: Record<Manager, ReadonlyArray<string>> = {
  pnpm: ['pnpm-lock.yaml'],
  yarn: ['yarn.lock'],
  bun: ['bun.lock', 'bun.lockb'],
  npm: ['package-lock.json'],
};

const Names = Schema.Record(Schema.String, Schema.Unknown);

const Package = Schema.Struct({
  connect: Schema.optionalKey(Schema.Unknown),
  packageManager: Schema.optionalKey(Schema.String),
  scripts: Schema.optionalKey(Schema.Record(Schema.String, Schema.String)),
  dependencies: Schema.optionalKey(Names),
  devDependencies: Schema.optionalKey(Names),
});

const decodePackage = Schema.decodeUnknownOption(Package);
const decodeApp = Schema.decodeUnknownOption(AppPackage);

const unready = (missing: string): PackageRead => ({
  _tag: 'Unready',
  missing,
});

const andAbove = (folder: string): ReadonlyArray<string> => {
  const parent = dirname(folder);
  return parent === folder ? [folder] : [folder, ...andAbove(parent)];
};

const sdkOf = (folder: string) =>
  andAbove(folder)
    .map((one) => join(one, 'node_modules', SDK))
    .find((sdk) => existsSync(join(sdk, 'package.json')));

const lockedWith = (folder: string) =>
  MANAGERS.find((manager) =>
    LOCKFILES[manager].some((file) => existsSync(join(folder, file))),
  );

const managerOf = (folder: string, named: string | undefined): Manager => {
  const byName = MANAGERS.find((manager) => named?.startsWith(`${manager}@`));
  if (byName !== undefined) return byName;
  for (const one of andAbove(folder)) {
    const found = lockedWith(one);
    if (found !== undefined) return found;
  }
  return 'npm';
};

const readJson = (file: string): unknown => {
  try {
    return JSON.parse(readFileSync(file, 'utf8'));
  } catch {
    return null;
  }
};

export const readPackage = (folder: string): PackageRead => {
  const json = readJson(join(folder, 'package.json'));
  const found = Option.getOrNull(decodePackage(json));
  if (found === null) return { _tag: 'None' };
  const { connect, dependencies, devDependencies } = found;
  const hasSdk = SDK in { ...dependencies, ...devDependencies };
  if (connect === undefined)
    return hasSdk
      ? unready('Its package.json has no “connect” block')
      : { _tag: 'None' };
  if (!hasSdk) return unready(`Its package.json doesn’t name ${SDK}`);
  const app = Option.getOrNull(decodeApp(json));
  if (app === null)
    return unready(
      'Its “connect” block needs an id, a name, an icon and a description',
    );
  const manager = managerOf(folder, found.packageManager);
  const sdk = sdkOf(folder);
  if (sdk === undefined) return unready(`Run ${manager} install in it first`);
  const { local, ...about } = app.connect;
  return {
    _tag: 'App',
    app: {
      ...about,
      output: local?.output ?? OUTPUT,
      command: local?.build ?? null,
      hasScript: found.scripts?.['build'] !== undefined,
      manager,
      sdk,
    },
  };
};

const isOn = (path: string, program: string) =>
  path
    .split(delimiter)
    .some((folder) => folder !== '' && existsSync(join(folder, program)));

export const howToBuild = (
  { command, hasScript, manager, sdk }: AppInFolder,
  path: string,
): HowToBuild => {
  if (command !== null)
    return { said: command, program: '/bin/sh', args: ['-c', command] };
  if (hasScript && isOn(path, manager))
    return {
      said: `${manager} run build`,
      program: manager,
      args: ['run', 'build'],
    };
  return {
    said: 'the Connect SDK',
    program: process.execPath,
    args: [join(sdk, 'bin/connect-app.mjs'), 'build'],
  };
};

type Manager = (typeof MANAGERS)[number];

export interface HowToBuild {
  readonly said: string;
  readonly program: string;
  readonly args: ReadonlyArray<string>;
}

export interface AppInFolder {
  readonly id: string;
  readonly name: string;
  readonly icon: string;
  readonly description: string;
  readonly output: string;
  readonly command: string | null;
  readonly hasScript: boolean;
  readonly manager: Manager;
  readonly sdk: string;
}

export type PackageRead =
  | { readonly _tag: 'None' }
  | { readonly _tag: 'Unready'; readonly missing: string }
  | { readonly _tag: 'App'; readonly app: AppInFolder };
