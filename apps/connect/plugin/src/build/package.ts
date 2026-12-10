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
import { DESCRIBE_FLAG } from '@kestack/connect-protocol/heartbeat';
import {
  ICON_FILE,
  latestOf,
  PACKAGE_FILE,
  PackageFile,
  PluginPackage,
  Reach,
  SemVer,
  SERVER_FILE,
  TABLES_FILE,
  VersionLogJson,
} from '@kestack/connect-protocol/package';
import { buildServer, SERVER_ENTRY } from './server.js';
import { buildUi, hasUi } from './ui.js';

export const PACKAGE_DIR = join('dist', 'package');

export const VERSIONS_FILE = 'versions.json';

export const ANY_CLI = '0.0.0';

export const ICON_SOURCE = join('src', 'assets', ICON_FILE);

const Described = Schema.fromJsonString(
  Schema.Struct({
    name: Schema.String,
    title: Schema.String,
    about: Schema.String,
    mcp: Schema.Boolean,
    reach: Schema.optionalKey(Reach),
    tables: Schema.optionalKey(Schema.Array(Schema.Unknown)),
  }),
);

const describe = (server: string) =>
  Schema.decodeUnknownSync(Described)(
    execFileSync(process.execPath, [server, DESCRIBE_FLAG], {
      encoding: 'utf8',
      stdio: ['ignore', 'pipe', 'inherit'],
      env: {},
    }),
  );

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
  if (hasUi(root)) await buildUi({ root, out });
  if (existsSync(join(root, ICON_SOURCE)))
    copyFileSync(join(root, ICON_SOURCE), join(out, ICON_FILE));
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
    ...(described.reach === undefined ? {} : { reach: described.reach }),
    minCli,
    files,
  });
  writeFileSync(
    join(out, PACKAGE_FILE),
    `${JSON.stringify(Schema.encodeSync(PluginPackage)(pkg), null, 2)}\n`,
  );
  return { out, pkg };
};
