import { Effect, Schema } from 'effect';
import {
  PluginHash,
  PluginName,
  PluginUses,
  Reach,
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

export const SHARED_MODULES = [
  'react',
  'react/jsx-runtime',
  'react-dom',
  'react-dom/client',
  'effect',
  'effect/ai',
  'effect/rpc',
  'lucide-react',
  '@tanstack/db',
  '@kestack/connect-plugin',
  '@kestack/connect-plugin/ui',
  '@kestack/kabuki',
  '@kestack/kabuki/react',
  '@kestack/kabuki/routing',
  '@kestack/std-toolkit/core',
  '@kestack/std-toolkit/eschema',
  '@kestack/std-toolkit/replica',
  '@kestack/ai-toolkit/projection',
  '@kestack/use-gesture',
  '@kestack/web-platform/recipes/swipe-row',
  '@kestack/web-platform/ui/blocks/app-shell',
  '@kestack/web-platform/ui/foundations',
  '@kestack/web-platform/ui/blocks/chat',
  '@kestack/web-platform/ui/blocks/code',
  '@kestack/web-platform/ui/blocks/freshness',
  '@kestack/web-platform/ui/blocks/gallery',
  '@kestack/web-platform/ui/blocks/header',
  '@kestack/web-platform/ui/blocks/list',
  '@kestack/web-platform/ui/blocks/markdown',
  '@kestack/web-platform/ui/blocks/page',
  '@kestack/web-platform/ui/blocks/prompt-editor',
  '@kestack/web-platform/ui/blocks/sidebar',
  '@kestack/web-platform/ui/blocks/stale-banner',
  '@kestack/web-platform/ui/blocks/status-dot',
  '@kestack/web-platform/ui/blocks/tab-bar',
  '@kestack/web-platform/ui/components/badge',
  '@kestack/web-platform/ui/components/button',
  '@kestack/web-platform/ui/components/checkbox',
  '@kestack/web-platform/ui/components/collapsible',
  '@kestack/web-platform/ui/components/copy-button',
  '@kestack/web-platform/ui/components/dialog',
  '@kestack/web-platform/ui/components/drawer',
  '@kestack/web-platform/ui/components/empty',
  '@kestack/web-platform/ui/components/field',
  '@kestack/web-platform/ui/components/input',
  '@kestack/web-platform/ui/components/menu',
  '@kestack/web-platform/ui/components/popover',
  '@kestack/web-platform/ui/components/radio-group',
  '@kestack/web-platform/ui/components/segmented-control',
  '@kestack/web-platform/ui/components/select',
  '@kestack/web-platform/ui/components/skeleton',
  '@kestack/web-platform/ui/components/spinner',
  '@kestack/web-platform/ui/components/switch',
  '@kestack/web-platform/ui/components/tabs',
  '@kestack/web-platform/ui/components/tooltip',
] as const;

export const SharedModule = Schema.Literals(SHARED_MODULES);
export type SharedModule = typeof SharedModule.Type;

export const SHARED_SCHEME = 'connect-shared:';

export const sharedSpecifier = (module: SharedModule) =>
  `${SHARED_SCHEME}${module}`;

const isSharedModule = (module: string): module is SharedModule =>
  (SHARED_MODULES as ReadonlyArray<string>).includes(module);

const SHARED_IMPORT = /(["'])connect-shared:([^"'\s]+)\1/g;

export const sharedIn = (code: string): ReadonlyArray<SharedModule> => [
  ...new Set(
    Array.from(
      code.matchAll(SHARED_IMPORT),
      ([, , module]) => module ?? '',
    ).filter(isSharedModule),
  ),
];

export const linkShared = (
  code: string,
  urlOf: (module: SharedModule) => string,
) =>
  code.replace(SHARED_IMPORT, (found, quote: string, module: string) =>
    isSharedModule(module) ? `${quote}${urlOf(module)}${quote}` : found,
  );

export const PackageFiles = Schema.Struct({
  [SERVER_FILE]: Schema.optionalKey(PluginHash),
  [UI_FILE]: Schema.optionalKey(PluginHash),
  [UI_CSS_FILE]: Schema.optionalKey(PluginHash),
  [ICON_FILE]: Schema.optionalKey(PluginHash),
  [TABLES_FILE]: Schema.optionalKey(PluginHash),
});
export type PackageFiles = typeof PackageFiles.Type;

export const PluginPackage = Schema.Struct({
  name: PluginName,
  title: Schema.optionalKey(Schema.String),
  about: Schema.String,
  uses: Schema.optionalKey(PluginUses),
  reach: Schema.optionalKey(Reach),
  mcp: Schema.Boolean,
  minCli: SemVer,
  files: PackageFiles,
  shared: Schema.optionalKey(Schema.Array(SharedModule)),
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
