import type { AnyActor, Snapshot } from '../../core/index.ts';
import type { AppRuntime } from './app.ts';

/** What an app left under its name: its Actor, and the Snapshot it was at. */
export interface Left {
  readonly actor: AnyActor;
  readonly snapshot: Snapshot;
}

interface Kept {
  readonly actor: AnyActor;
  readonly app?: AppRuntime;
  readonly snapshot: () => Snapshot;
}

/** Told when an app is mounted under its name, and when it lets the name go. */
export type Watcher = (app: AppRuntime, mounted: boolean) => void;

interface Apps {
  readonly kept: Map<string, Kept>;
  readonly watchers: Set<Watcher>;
}

const KEY = Symbol.for('@kestack/kabuki/registry');

const apps = (): Apps => {
  const global = globalThis as { [KEY]?: Apps };
  return (global[KEY] ??= { kept: new Map(), watchers: new Set() });
};

const tell = (app: AppRuntime, mounted: boolean) => {
  for (const watcher of apps().watchers) {
    try {
      watcher(app, mounted);
    } catch (error) {
      console.error(`[@kestack/kabuki] a registry watcher failed`, error);
    }
  }
};

/**
 * Every app drawn in this page, by its name, kept across hot reloads.
 *
 * DevTools watch it to find the apps a page runs.
 */
export const registry = {
  /** What an app left under its name, if one was drawn under it. */
  left: (name: string): Left | undefined => {
    const kept = apps().kept.get(name);
    return kept && { actor: kept.actor, snapshot: kept.snapshot() };
  },
  /** The app mounted under a name now, if any. */
  app: (name: string): AppRuntime | undefined => apps().kept.get(name)?.app,
  /** Every app mounted now. */
  apps: (): ReadonlyArray<AppRuntime> =>
    [...apps().kept.values()].flatMap(({ app }) => (app ? [app] : [])),
  /** Mounts an app under its name: false when another app holds it. */
  claim: (
    name: string,
    app: AppRuntime,
    actor: AnyActor,
    snapshot: () => Snapshot,
  ): boolean => {
    const held = apps().kept.get(name)?.app;
    if (held !== undefined && held !== app) return false;
    apps().kept.set(name, { actor, app, snapshot });
    if (held === undefined) tell(app, true);
    return true;
  },
  /** Lets an app's name go, keeping the Snapshot it was at. */
  release: (name: string, app: AppRuntime) => {
    const kept = apps().kept.get(name);
    if (kept?.app !== app) return;
    const snapshot = kept.snapshot();
    apps().kept.set(name, { actor: kept.actor, snapshot: () => snapshot });
    tell(app, false);
  },
  /** Tells the watcher of every app mounted now and from now on; call what it returns to stop. */
  watch: (watcher: Watcher): (() => void) => {
    const { watchers } = apps();
    const once: Watcher = (app, mounted) => watcher(app, mounted);
    watchers.add(once);
    for (const app of registry.apps()) once(app, true);
    return () => void watchers.delete(once);
  },
  /** Forgets every app left. */
  clear: () => apps().kept.clear(),
};
