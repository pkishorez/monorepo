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
import { join, relative } from 'node:path';
import { Schema } from 'effect';
import { DESCRIBE_FLAG } from '@kestack/connect-plugin-contract/server';
import { parseContract } from '@kestack/rpc-toolkit/snapshot';
import {
  ACTIONS_SNAPSHOT_FILE,
  Generations,
  ICON_FILE,
  PACKAGE_FILE,
  PackageFile,
  PluginPackage,
  SERVER_FILE,
  TABLES_FILE,
} from '@kestack/connect-plugin-contract/package';
import {
  Permissions,
  Reach,
  Risk,
  Runner,
  SemVer,
  SKILL_FILE,
} from '@kestack/connect-plugin-contract/shared';
import { buildServer, SERVER_ENTRIES, serverEntryOf } from './server.js';
import { buildUi, uiEntryOf } from './ui.js';

export const PACKAGE_DIR = join('dist', 'package');

export const ICON_SOURCE = join('src', 'assets', ICON_FILE);

const ICON_ASSET_DIR = 'assets';

export const SKILL_SOURCE = SKILL_FILE;

const DescribedTool = Schema.Struct({
  name: Schema.String,
  about: Schema.String,
  changes: Schema.Boolean,
  confirm: Schema.optionalKey(Schema.Boolean),
  risk: Schema.optionalKey(Risk),
});

const Described = Schema.fromJsonString(
  Schema.Struct({
    name: Schema.String,
    title: Schema.String,
    about: Schema.String,
    minCli: SemVer,
    contracts: Schema.optionalKey(Generations),
    mcp: Schema.Boolean,
    reach: Schema.optionalKey(Reach),
    takesLinks: Schema.optionalKey(Schema.Boolean),
    checks: Schema.optionalKey(Schema.Boolean),
    runs: Schema.optionalKey(Schema.Array(Runner)),
    tables: Schema.optionalKey(Schema.Array(Schema.Unknown)),
    tools: Schema.optionalKey(Schema.Array(DescribedTool)),
    permissions: Schema.optionalKey(Permissions),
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

const generations = (
  root: string,
  described: Generations | undefined,
): Generations => {
  const actions = join(root, ACTIONS_SNAPSHOT_FILE);
  return {
    ...described,
    ...(existsSync(actions)
      ? {
          actions: parseContract(JSON.parse(readFileSync(actions, 'utf8')))
            .generation,
        }
      : {}),
  };
};

const sha256 = (file: string) =>
  createHash('sha256').update(readFileSync(file)).digest('hex');

export interface Built {
  readonly out: string;
  readonly pkg: PluginPackage;
  readonly entries: ReadonlyArray<string>;
}

export const buildPackage = async (root: string): Promise<Built> => {
  const server = serverEntryOf(root);
  if (server === null)
    throw new Error(
      `${root} has no ${SERVER_ENTRIES.join(' or ')}: it is not a Plugin`,
    );
  const out = join(root, PACKAGE_DIR);
  rmSync(out, { recursive: true, force: true });
  mkdirSync(out, { recursive: true });
  await buildServer(root, out);
  const described = describe(join(out, SERVER_FILE));
  const ui = uiEntryOf(root);
  if (ui !== null) await buildUi({ root, out });
  if (existsSync(join(root, ICON_SOURCE))) {
    copyFileSync(join(root, ICON_SOURCE), join(out, ICON_FILE));
    mkdirSync(join(out, ICON_ASSET_DIR), { recursive: true });
    copyFileSync(join(root, ICON_SOURCE), join(out, ICON_ASSET_DIR, ICON_FILE));
  }
  if (existsSync(join(root, SKILL_SOURCE)))
    copyFileSync(join(root, SKILL_SOURCE), join(out, SKILL_FILE));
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
    ...(described.takesLinks === true ? { takesLinks: true } : {}),
    ...(described.checks === true ? { checks: true } : {}),
    ...(described.runs === undefined ? {} : { runs: described.runs }),
    minCli: described.minCli,
    contracts: generations(root, described.contracts),
    files,
    ...(described.tools === undefined || described.tools.length === 0
      ? {}
      : {
          tools: described.tools.map((tool) => ({
            name: tool.name,
            about: tool.about,
            changes: tool.changes,
            confirm: tool.confirm ?? false,
            ...(tool.risk === undefined ? {} : { risk: tool.risk }),
          })),
        }),
    ...(described.permissions === undefined ||
    Object.keys(described.permissions).length === 0
      ? {}
      : { permissions: described.permissions }),
  });
  writeFileSync(
    join(out, PACKAGE_FILE),
    `${JSON.stringify(Schema.encodeSync(PluginPackage)(pkg), null, 2)}\n`,
  );
  return {
    out,
    pkg,
    entries: [server, ...(ui === null ? [] : [relative(root, ui)])],
  };
};
