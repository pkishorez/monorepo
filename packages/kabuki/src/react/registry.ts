import type { AnyActor, History } from '../core/index.ts';

export interface Left {
  readonly actor: AnyActor;
  readonly history: History;
}

interface Kept {
  readonly actor: AnyActor;
  readonly history: () => History;
  readonly live?: object;
}

const KEY = Symbol.for('@kestack/kabuki/apps');

const apps = (): Map<string, Kept> => {
  const global = globalThis as { [KEY]?: Map<string, Kept> };
  return (global[KEY] ??= new Map());
};

export const registry = {
  left: (name: string): Left | undefined => {
    const kept = apps().get(name);
    return kept && { actor: kept.actor, history: kept.history() };
  },
  history: (name: string): History | undefined => apps().get(name)?.history(),
  claim: (
    name: string,
    app: object,
    actor: AnyActor,
    history: () => History,
  ): boolean => {
    const live = apps().get(name)?.live;
    if (live !== undefined && live !== app) return false;
    apps().set(name, { actor, history, live: app });
    return true;
  },
  release: (name: string, app: object) => {
    const kept = apps().get(name);
    if (kept?.live !== app) return;
    const history = kept.history();
    apps().set(name, { actor: kept.actor, history: () => history });
  },
  clear: () => apps().clear(),
};
