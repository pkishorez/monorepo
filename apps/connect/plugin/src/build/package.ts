import { execFileSync } from 'node:child_process';
import { createHash } from 'node:crypto';
import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { join } from 'node:path';
import { Schema } from 'effect';
import { DESCRIBE_FLAG } from '../contract/host/index.js';
import {
  ICON_FILE,
  PACKAGE_FILE,
  PackageFile,
  PluginPackage,
  PluginUses,
  SERVER_FILE,
  TABLES_FILE,
} from '../contract/index.js';
import { latestOf, VersionLogJson } from '../contract/version-log/index.js';
import { SemVer } from '@kestack/connect-protocol/package';
import { buildServer, SERVER_ENTRY } from './server.js';
import { buildUi, hasUi } from './ui.js';

export const PACKAGE_DIR = join('dist', 'package');

export const VERSIONS_FILE = 'versions.json';

export const ANY_CLI = '0.0.0';

const Described = Schema.fromJsonString(
  Schema.Struct({
    name: Schema.String,
    title: Schema.String,
    about: Schema.String,
    mcp: Schema.Boolean,
    uses: Schema.optionalKey(PluginUses),
    tables: Schema.optionalKey(Schema.Array(Schema.Unknown)),
  }),
);

const PackageName = Schema.fromJsonString(
  Schema.Struct({ name: Schema.String }),
);

const describe = (server: string) =>
  Schema.decodeUnknownSync(Described)(
    execFileSync(process.execPath, [server, DESCRIBE_FLAG], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
      env: {},
    }),
  );

const ownName = (root: string) =>
  Schema.decodeUnknownSync(PackageName)(
    readFileSync(join(root, 'package.json'), 'utf8'),
  ).name;

const loggedMinCli = (root: string) => {
  const file = join(root, VERSIONS_FILE);
  if (!existsSync(file)) return null;
  return latestOf(
    Schema.decodeUnknownSync(VersionLogJson)(readFileSync(file, 'utf8')),
  ).minCli;
};

const sha256 = (file: string) =>
  createHash('sha256').update(readFileSync(file)).digest('hex');

export interface Built {
  readonly out: string;
  readonly pkg: PluginPackage;
  readonly bundled: ReadonlyArray<string>;
}

export const buildPackage = async (options: {
  readonly root: string;
  readonly minCli?: string | null;
}): Promise<Built> => {
  const { root } = options;
  if (!existsSync(join(root, SERVER_ENTRY)))
    throw new Error(`${root} has no ${SERVER_ENTRY}: it is not a Plugin`);
  const minCli = Schema.decodeUnknownSync(SemVer)(
    options.minCli ?? loggedMinCli(root) ?? ANY_CLI,
  );
  const out = join(root, PACKAGE_DIR);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  await buildServer(root, out);
  const described = describe(join(out, SERVER_FILE));
  const ui = hasUi(root)
    ? await buildUi({ root, out, own: ownName(root) })
    : null;
  if (existsSync(join(root, ICON_FILE)))
    copyFileSync(join(root, ICON_FILE), join(out, ICON_FILE));
  if ((described.tables ?? []).length > 0)
    writeFileSync(
      join(out, TABLES_FILE),
      `${JSON.stringify(described.tables, null, 2)}\n`,
    );
  const files = Object.fromEntries(
    PackageFile.literals
      .filter((file) => existsSync(join(out, file)))
      .map((file) => [file, sha256(join(out, file))]),
  );
  const pkg = Schema.decodeUnknownSync(PluginPackage)({
    name: described.name,
    title: described.title,
    about: described.about,
    mcp: described.mcp,
    ...(described.uses === undefined ? {} : { uses: described.uses }),
    minCli,
    files,
    ...(ui === null ? {} : { shared: ui.shared }),
  });
  writeFileSync(
    join(out, PACKAGE_FILE),
    `${JSON.stringify(Schema.encodeSync(PluginPackage)(pkg), null, 2)}\n`,
  );
  return { out, pkg, bundled: ui?.bundled ?? [] };
};
