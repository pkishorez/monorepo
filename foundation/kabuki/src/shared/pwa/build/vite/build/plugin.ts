import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join, resolve } from 'node:path';
import type { AliasOptions, Plugin, ResolvedConfig, ViteBuilder } from 'vite';
import {
  appBase,
  type BuildId,
  computeBuildId,
  MANIFEST_URL,
  manifestIconUrls,
  type PrecacheList,
  type ResolvedPwaConfig,
  withManifestDefaults,
  type WorkerBuildInfo,
  workerConfigOf,
} from '../../index.ts';
import { bundleFiles, overlay, readTree } from './files.ts';
import {
  normalizeBase,
  revisionOf,
  type Selection,
  selectAssets,
} from './precache.ts';

export interface BuildState {
  assets: Selection | null;
  buildId: BuildId | null;
  builtAt: string | null;
}

export const makeBuildState = (): BuildState => ({
  assets: null,
  buildId: null,
  builtAt: null,
});

/** What a PWA build wrote, once its worker is beside the client's files. */
export interface PwaWritten {
  readonly buildId: BuildId;
  /** When the build ran, ISO 8601, as the pages' `web-platform:built-at` says. */
  readonly builtAt: string;
  /** The app's folder, Vite's `root`. */
  readonly root: string;
  /** The client's output folder, where every precached file is. */
  readonly outDir: string;
  /** The path the app is served under, `/` or `/docs/`. */
  readonly base: string;
  readonly precache: PrecacheList;
}

const BEGIN = '# web-platform pwa: begin';
const END = '# web-platform pwa: end';

const withoutManagedBlock = (text: string): string => {
  const begin = text.indexOf(BEGIN);
  const end = text.indexOf(END);
  if (begin === -1 || end < begin) return text;
  return text.slice(0, begin) + text.slice(end + END.length).replace(/^\n/, '');
};

export const mergeHeaders = (
  existing: string | null,
  paths: ReadonlyArray<string>,
): string => {
  const own = withoutManagedBlock(existing ?? '');
  const listed = new Set(
    own
      .split('\n')
      .filter((line) => line.length > 0 && !/^\s/.test(line))
      .map((line) => line.trim()),
  );
  const rules = paths
    .filter((path) => !listed.has(path))
    .map((path) => `${path}\n  Cache-Control: no-cache`);
  if (rules.length === 0) return own;
  const head = own.length === 0 || own.endsWith('\n') ? own : `${own}\n`;
  return `${head}${BEGIN}\n${rules.join('\n')}\n${END}\n`;
};

const NAME = '@kestack/kabuki:pwa-build';

const writeOutput = async (path: string, content: string) => {
  await mkdir(dirname(path), { recursive: true });
  await writeFile(path, content);
};

const readOptional = (path: string): Promise<string | null> =>
  readFile(path, 'utf8').catch((error: NodeJS.ErrnoException) => {
    if (error.code === 'ENOENT') return null;
    throw error;
  });

export type WorkerScript = (
  build: {
    readonly info: WorkerBuildInfo;
    readonly root: string;
    readonly mode: string;
    readonly alias: AliasOptions;
    readonly conditions: ReadonlyArray<string>;
    readonly minify: boolean;
  } | null,
) => Promise<string>;

const SHELL_FILE = '_shell.html';

const withShell = async (
  assets: Selection,
  outDir: string,
  base: string,
): Promise<Selection> => {
  const bytes = await readFile(join(outDir, SHELL_FILE)).catch(
    (error: NodeJS.ErrnoException) => {
      if (error.code === 'ENOENT') return null;
      throw error;
    },
  );
  if (bytes === null) return assets;
  const url = `${normalizeBase(base)}${SHELL_FILE}`;
  return {
    entries: [
      ...assets.entries.filter((entry) => entry.url !== url),
      { url, revision: revisionOf(bytes), bytes: bytes.byteLength },
    ],
    bytes: assets.bytes + bytes.byteLength,
  };
};

export const buildPlugin = (
  config: ResolvedPwaConfig,
  state: BuildState,
  workerScript: WorkerScript,
  built: (buildId: BuildId) => void = () => {},
  written: (pwa: PwaWritten) => Promise<void> | void = () => {},
): Plugin => {
  let vite: ResolvedConfig;

  const writeWorker = async (builder: ViteBuilder) => {
    const environments = Object.values(builder.environments);
    if (environments.every((environment) => !environment.isBuilt)) {
      for (const environment of environments) await builder.build(environment);
    }
    const client = builder.environments['client'];
    if (!client) throw new Error('kabuki/pwa: no client environment');
    const outDir = resolve(client.config.root, client.config.build.outDir);
    if (state.assets)
      state.assets = await withShell(state.assets, outDir, client.config.base);
    const info = config.enabled ? finalBuildInfo() : null;
    const script = await workerScript(
      info
        ? {
            info,
            root: client.config.root,
            mode: vite.mode,
            alias: vite.resolve.alias,
            conditions: client.config.resolve.conditions,
            minify: client.config.build.minify !== false,
          }
        : null,
    );
    await writeOutput(join(outDir, config.swUrl), script);
    const headersPath = join(outDir, '_headers');
    await writeOutput(
      headersPath,
      mergeHeaders(await readOptional(headersPath), [
        config.swUrl,
        MANIFEST_URL,
      ]),
    );
    if (info)
      await written({
        buildId: info.buildId,
        builtAt: info.builtAt,
        root: client.config.root,
        outDir,
        base: normalizeBase(client.config.base),
        precache: info.precache,
      });
  };

  const finalBuildInfo = () => {
    const { assets, buildId } = state;
    if (!assets || !buildId) {
      throw new Error(
        'kabuki/pwa: the client environment produced no Build ID',
      );
    }
    if (assets.bytes > config.precache.warnAboveBytes) {
      vite.logger.warn(
        `kabuki/pwa: the Precache is ${(assets.bytes / 1024 / 1024).toFixed(1)} MiB; every install downloads all of it. Narrow it with precache.exclude.`,
      );
    }
    return {
      buildId,
      builtAt: state.builtAt ?? new Date().toISOString(),
      precache: assets.entries,
      config: workerConfigOf(config),
    };
  };

  return {
    name: NAME,
    apply: 'build',
    enforce: 'post',
    sharedDuringBuild: true,
    configResolved(resolved) {
      vite = resolved;
    },
    async generateBundle(_options, bundle) {
      if (this.environment.name !== 'client') return;
      this.emitFile({
        type: 'asset',
        fileName: MANIFEST_URL.slice(1),
        source: `${JSON.stringify(withManifestDefaults(config.manifest, appBase(this.environment.config.base)), null, 2)}\n`,
      });
      if (!config.enabled) return;
      const env = this.environment.config;
      const publicFiles =
        env.publicDir && env.build.copyPublicDir
          ? await readTree(env.publicDir)
          : [];
      const assets = selectAssets(overlay(publicFiles, bundleFiles(bundle)), {
        ...config.precache,
        iconUrls: manifestIconUrls(config.manifest),
        base: env.base,
      });
      for (const url of assets.missingIcons) {
        this.warn(`manifest icon ${url} is not in the build output`);
      }
      state.assets = assets;
      state.buildId = computeBuildId({
        precache: assets.entries,
        config: workerConfigOf(config),
      });
      built(state.buildId);
    },
    buildApp: { order: 'post', handler: writeWorker },
  };
};
