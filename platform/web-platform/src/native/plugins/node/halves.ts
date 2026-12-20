import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { dirname, join } from 'node:path';

/** A plugin's halves outside the page, each a door of its package. */
export interface PluginHalves {
  readonly worker?: string;
  readonly desktop?: string;
}

/** Native mobile requirements declared by a plugin package under `kestack.plugin`. */
export interface PluginNativeRequirements {
  /** Capacitor native packages the app must install directly so `cap sync` links them. */
  readonly capacitor?: ReadonlyArray<string>;
  readonly ios?: {
    /** Keys required in the iOS app's `Info.plist`, such as usage descriptions. */
    readonly plistKeys?: ReadonlyArray<string>;
  };
  readonly android?: {
    /** Android permission names required in `AndroidManifest.xml`. */
    readonly permissions?: ReadonlyArray<string>;
  };
}

/** Metadata discovered for a plugin package (direct or transitive) in an app's dependency tree. */
export interface PluginPackageInfo {
  readonly name: string;
  /** The package's version, from its `package.json`. */
  readonly version: string;
  readonly direct: boolean;
  readonly hasCapacitorNative: boolean;
  readonly halves: PluginHalves;
  readonly native: PluginNativeRequirements;
}

interface ManifestPlugin extends PluginHalves, PluginNativeRequirements {}

interface Manifest {
  readonly version?: string;
  readonly dependencies?: Readonly<Record<string, string>>;
  readonly capacitor?: {
    readonly ios?: unknown;
    readonly android?: unknown;
  };
  readonly kestack?: { readonly plugin?: ManifestPlugin };
}

const read = (path: string): Manifest =>
  JSON.parse(readFileSync(path, 'utf8')) as Manifest;

const resolveManifestPath = (
  from: string,
  name: string,
): string | undefined => {
  for (let at = from; ; at = dirname(at)) {
    const path = join(at, 'node_modules', name, 'package.json');
    if (existsSync(path)) return path;
    if (dirname(at) === at) return undefined;
  }
};

const canonical = (path: string): string => {
  try {
    return realpathSync(path);
  } catch {
    return path;
  }
};

const hasNativeRequirements = (plugin: ManifestPlugin | undefined): boolean =>
  plugin !== undefined &&
  ((plugin.capacitor?.length ?? 0) > 0 ||
    (plugin.ios?.plistKeys?.length ?? 0) > 0 ||
    (plugin.android?.permissions?.length ?? 0) > 0);

const hasHalves = (plugin: ManifestPlugin | undefined): boolean =>
  plugin !== undefined &&
  (plugin.worker !== undefined || plugin.desktop !== undefined);

/**
 * Every plugin package an app at `root` depends on (directly or transitively),
 * with its non-page halves and native mobile requirements, in traversal order.
 */
export const pluginPackages = (
  root: string,
): ReadonlyArray<PluginPackageInfo> => {
  const ownPath = join(root, 'package.json');
  if (!existsSync(ownPath)) return [];
  const own = read(ownPath);
  const directNames = Object.keys(own.dependencies ?? {});
  const directSet = new Set(directNames);

  const visitedPaths = new Set<string>([canonical(ownPath)]);
  const seenNames = new Set<string>();
  const found: PluginPackageInfo[] = [];

  const visit = (from: string, deps: ReadonlyArray<string>) => {
    for (const name of deps) {
      const path =
        resolveManifestPath(from, name) ?? resolveManifestPath(root, name);
      if (path === undefined) continue;
      const real = canonical(path);
      if (visitedPaths.has(real)) continue;
      visitedPaths.add(real);

      const manifest = read(path);
      const plugin = manifest.kestack?.plugin;
      const hasCapacitorNative =
        manifest.capacitor?.ios !== undefined ||
        manifest.capacitor?.android !== undefined;

      if (
        !seenNames.has(name) &&
        (hasCapacitorNative ||
          hasHalves(plugin) ||
          hasNativeRequirements(plugin))
      ) {
        seenNames.add(name);
        const halves: PluginHalves = {
          ...(plugin?.worker !== undefined ? { worker: plugin.worker } : {}),
          ...(plugin?.desktop !== undefined ? { desktop: plugin.desktop } : {}),
        };
        const native: PluginNativeRequirements = {
          ...(plugin?.capacitor !== undefined
            ? { capacitor: plugin.capacitor }
            : {}),
          ...(plugin?.ios !== undefined ? { ios: plugin.ios } : {}),
          ...(plugin?.android !== undefined ? { android: plugin.android } : {}),
        };
        found.push({
          name,
          version: manifest.version ?? '0.0.0',
          direct: directSet.has(name),
          hasCapacitorNative,
          halves,
          native,
        });
      }

      const childDeps = Object.keys(manifest.dependencies ?? {});
      if (childDeps.length > 0) visit(dirname(real), childDeps);
    }
  };

  visit(root, directNames);
  return found;
};

/**
 * The version of each native plugin the app at `root` carries.
 *
 * A native plugin has a Capacitor half or a desktop half. A website names
 * them in its manifest, and a native app is built with them.
 */
export const nativePluginVersions = (
  root: string,
): Readonly<Record<string, string>> =>
  Object.fromEntries(
    pluginPackages(root)
      .filter(
        (plugin) =>
          plugin.hasCapacitorNative || plugin.halves.desktop !== undefined,
      )
      .map((plugin) => [plugin.name, plugin.version]),
  );

/** The specifier of `half` for every plugin the app at `root` depends on (directly or transitively), in traversal order. */
export const pluginHalves = (
  root: string,
  half: keyof PluginHalves,
): ReadonlyArray<string> =>
  pluginPackages(root).flatMap(({ name, halves }) => {
    const door = halves[half];
    if (door === undefined) return [];
    return [door === '.' ? name : `${name}/${door.replace(/^\.\//, '')}`];
  });
