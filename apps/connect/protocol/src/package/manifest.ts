import { Effect, Schema } from 'effect';
import {
  KeyName,
  PluginHash,
  PluginName,
  PluginUses,
  Reach,
  Risk,
  Runner,
  SemVer,
} from '../shared/index.js';

export const PACKAGE_FILE = 'plugin.json';

export const SERVER_FILE = 'server.mjs';

export const UI_FILE = 'ui.mjs';

export const UI_CSS_FILE = 'ui.css';

export const ICON_FILE = 'icon.svg';

export const TABLES_FILE = 'tables.json';

export const PackageFile = Schema.Literals([
  SERVER_FILE,
  UI_FILE,
  UI_CSS_FILE,
  ICON_FILE,
  TABLES_FILE,
]);
export type PackageFile = typeof PackageFile.Type;

export const PackageFileName = Schema.Literals([
  PACKAGE_FILE,
  SERVER_FILE,
  UI_FILE,
  UI_CSS_FILE,
  ICON_FILE,
]);
export type PackageFileName = typeof PackageFileName.Type;

const TYPES: Readonly<Record<string, string>> = {
  mjs: 'text/javascript; charset=utf-8',
  css: 'text/css; charset=utf-8',
  json: 'application/json; charset=utf-8',
  svg: 'image/svg+xml',
};

export const contentTypeOf = (file: string) =>
  TYPES[file.slice(file.lastIndexOf('.') + 1)] ?? 'application/octet-stream';

export const PackageFiles = Schema.Struct({
  [SERVER_FILE]: Schema.optionalKey(PluginHash),
  [UI_FILE]: Schema.optionalKey(PluginHash),
  [UI_CSS_FILE]: Schema.optionalKey(PluginHash),
  [ICON_FILE]: Schema.optionalKey(PluginHash),
  [TABLES_FILE]: Schema.optionalKey(PluginHash),
});
export type PackageFiles = typeof PackageFiles.Type;

export const PackageTool = Schema.Struct({
  name: Schema.String,
  about: Schema.String,
  changes: Schema.Boolean,
  confirm: Schema.Boolean,
  risk: Schema.optionalKey(Risk),
});
export type PackageTool = typeof PackageTool.Type;

export const Permissions = Schema.Struct({
  keys: Schema.optionalKey(Schema.Array(KeyName)),
  agents: Schema.optionalKey(Schema.Boolean),
  files: Schema.optionalKey(Schema.Boolean),
  network: Schema.optionalKey(Schema.Boolean),
});
export type Permissions = typeof Permissions.Type;

export const PluginPackage = Schema.Struct({
  name: PluginName,
  title: Schema.optionalKey(Schema.String),
  about: Schema.String,
  uses: Schema.optionalKey(PluginUses),
  reach: Schema.optionalKey(Reach),
  takesLinks: Schema.optionalKey(Schema.Boolean),
  checks: Schema.optionalKey(Schema.Boolean),
  runs: Schema.optionalKey(Schema.Array(Runner)),
  mcp: Schema.Boolean,
  minCli: SemVer,
  files: PackageFiles,
  shared: Schema.optionalKey(Schema.Array(Schema.String)),
  tools: Schema.optionalKey(Schema.Array(PackageTool)),
  permissions: Schema.optionalKey(Permissions),
});
export type PluginPackage = typeof PluginPackage.Type;

export const PluginPackageJson = Schema.fromJsonString(PluginPackage);

const hex = (digest: ArrayBuffer) =>
  Array.from(new Uint8Array(digest), (byte) =>
    byte.toString(16).padStart(2, '0'),
  ).join('');

export const packageHash = (bytes: Uint8Array): Effect.Effect<string> =>
  Effect.map(
    Effect.promise(() =>
      globalThis.crypto.subtle.digest('SHA-256', new Uint8Array(bytes)),
    ),
    hex,
  );
