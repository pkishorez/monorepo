import { Schema, Struct } from 'effect';
import { BuildId, PrecacheList } from './version.ts';
import { DEFAULT_ICONS, WebAppManifest } from './manifest.ts';
import { StrategyRule } from './strategy.ts';
import { PRESET_NAMES, PRESETS } from './presets.ts';

const DARK_BACKGROUND = '#0a0a0a';

const Path = Schema.String.check(Schema.isStartingWith('/'));
const PositiveInt = Schema.Int.check(Schema.isGreaterThan(0));
const ResetNumber = Schema.Int.check(Schema.isGreaterThanOrEqualTo(0));

export const NavigationConfig = Schema.Struct({
  denylist: Schema.Array(Path),
});
export type NavigationConfig = typeof NavigationConfig.Type;

export const UpdateConfig = Schema.Struct({
  checkIntervalMinutes: PositiveInt,
});
export type UpdateConfig = typeof UpdateConfig.Type;

const PrecacheConfig = Schema.Struct({
  include: Schema.Array(Schema.String),
  exclude: Schema.Array(Schema.String),
  warnAboveBytes: PositiveInt,
});

const ManifestOptions = WebAppManifest.mapFields(Struct.omit(['name']));

/**
 * Options to `pwa({...})`.
 *
 * Only `name` is required; see `resolvePwaConfig`.
 */
export const PwaOptions = Schema.Struct({
  name: Schema.NonEmptyString,
  enabled: Schema.optionalKey(Schema.Boolean),
  dev: Schema.optionalKey(Schema.Boolean),
  preset: Schema.optionalKey(Schema.Literals(PRESET_NAMES)),
  manifest: Schema.optionalKey(ManifestOptions),
  splash: Schema.optionalKey(Schema.Boolean),
  precache: Schema.optionalKey(
    PrecacheConfig.mapFields((f) => ({
      include: Schema.optionalKey(f.include),
      exclude: Schema.optionalKey(f.exclude),
      warnAboveBytes: Schema.optionalKey(f.warnAboveBytes),
    })),
  ),
  strategies: Schema.optionalKey(Schema.Array(StrategyRule)),
  navigation: Schema.optionalKey(
    NavigationConfig.mapFields((f) => ({
      denylist: Schema.optionalKey(f.denylist),
    })),
  ),
  neverCache: Schema.optionalKey(Schema.Array(Path)),
  update: Schema.optionalKey(
    UpdateConfig.mapFields((f) => ({
      checkIntervalMinutes: Schema.optionalKey(f.checkIntervalMinutes),
    })),
  ),
  reset: Schema.optionalKey(ResetNumber),
  worker: Schema.optionalKey(Schema.NonEmptyString),
  plugins: Schema.optionalKey(Schema.Array(Schema.NonEmptyString)),
  swUrl: Schema.optionalKey(Path),
  version: Schema.optionalKey(
    Schema.Struct({
      commit: Schema.optionalKey(Schema.NonEmptyString),
      builtAt: Schema.optionalKey(Schema.NonEmptyString),
    }),
  ),
});
/** What the user writes. */
export type PwaOptions = typeof PwaOptions.Encoded;

export interface ResolvedPwaConfig {
  readonly enabled: boolean;
  readonly dev: boolean;
  readonly preset: (typeof PRESET_NAMES)[number];
  readonly manifest: WebAppManifest;
  readonly splash: boolean;
  readonly precache: typeof PrecacheConfig.Type;
  readonly strategies: ReadonlyArray<StrategyRule>;
  readonly navigation: NavigationConfig;
  readonly neverCache: ReadonlyArray<string>;
  readonly update: UpdateConfig;
  readonly reset: number;
  readonly worker: string | null;
  readonly plugins: ReadonlyArray<string>;
  readonly swUrl: string;
  readonly version: {
    readonly commit: string | null;
    readonly builtAt: string | null;
  };
}

export const resolvePwaConfig = (
  options: typeof PwaOptions.Type,
): ResolvedPwaConfig => {
  const preset = options.preset ?? 'app';
  const defaults = PRESETS[preset];
  return {
    enabled: options.enabled ?? true,
    dev: options.dev ?? false,
    preset,
    manifest: {
      theme_color: DARK_BACKGROUND,
      background_color: DARK_BACKGROUND,
      icons: DEFAULT_ICONS,
      ...options.manifest,
      name: options.name,
    },
    splash: options.splash ?? false,
    precache: {
      include: options.precache?.include ?? [],
      exclude: options.precache?.exclude ?? [],
      warnAboveBytes: options.precache?.warnAboveBytes ?? 5 * 1024 * 1024,
    },
    strategies: [...(options.strategies ?? []), ...defaults.strategies],
    navigation: {
      denylist: options.navigation?.denylist ?? [],
    },
    neverCache: options.neverCache ?? ['/api/auth/'],
    update: {
      checkIntervalMinutes: options.update?.checkIntervalMinutes ?? 60,
    },
    reset: options.reset ?? 0,
    worker: options.worker ?? null,
    plugins: options.plugins ?? [],
    swUrl: options.swUrl ?? '/sw.js',
    version: {
      commit: options.version?.commit ?? null,
      builtAt: options.version?.builtAt ?? null,
    },
  };
};

export const WorkerConfig = Schema.Struct({
  strategies: Schema.Array(StrategyRule),
  navigation: NavigationConfig,
  neverCache: Schema.Array(Path),
  reset: ResetNumber,
});
export type WorkerConfig = typeof WorkerConfig.Type;

export const workerConfigOf = (config: ResolvedPwaConfig): WorkerConfig => ({
  strategies: config.strategies,
  navigation: config.navigation,
  neverCache: config.neverCache,
  reset: config.reset,
});

export const WorkerBuildInfo = Schema.Struct({
  buildId: BuildId,
  builtAt: Schema.String,
  precache: PrecacheList,
  config: WorkerConfig,
});
export type WorkerBuildInfo = typeof WorkerBuildInfo.Type;

export const ClientBuildInfo = Schema.Struct({
  enabled: Schema.Boolean,
  swUrl: Path,
  scope: Path,
  update: UpdateConfig,
  buildId: Schema.NullOr(BuildId),
  builtAt: Schema.NullOr(Schema.String),
  commit: Schema.NullOr(Schema.String),
  name: Schema.NonEmptyString,
  title: Schema.NonEmptyString,
  splash: Schema.Boolean,
  manifestUrl: Path,
  appleTouchIconUrl: Schema.NullOr(Schema.String),
});
export type ClientBuildInfo = typeof ClientBuildInfo.Type;
