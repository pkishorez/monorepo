import { Runtime } from '@kestack/kabuki';
import type { Snapshot } from '@kestack/kabuki';
import type { AnyActor, Entry, Played } from '@kestack/kabuki/types';
import type { AppRuntime } from '@kestack/kabuki/react/types';

export interface Recorded {
  readonly id: number;
  readonly entry: Entry;
}

export interface Replayed {
  readonly before: Snapshot;
  readonly after: Snapshot;
  readonly played: Played;
}

export interface Recorder {
  readonly app: AppRuntime;
  readonly start: Snapshot | null;
  readonly entries: ReadonlyArray<Recorded>;
  readonly head: number | null;
  readonly line: number;
  readonly window: number;
  readonly seeking: number | 'start' | null;
  entry(id: number): Recorded | undefined;
  snapshotAt(id: number | null): Snapshot;
  replayed(id: number): Replayed;
  seek(id: number | null): void;
  toHead(): void;
  fork(id: number | null): void;
  keep(window: number): void;
  subscribe(listener: () => void): () => void;
}

export const WINDOW = 500;

const recorders = new WeakMap<AppRuntime, Recorder>();

export const recorderOf = (
  app: AppRuntime,
  options: { readonly window?: number } = {},
): Recorder => {
  const kept = recorders.get(app);
  if (kept) return kept;
  const made = record(app, options.window ?? WINDOW);
  recorders.set(app, made);
  return made;
};

const tryApply = (runtime: Runtime, entry: Entry): Played => {
  try {
    return runtime.apply(entry);
  } catch {
    return { outcome: 'dropped', commands: [], emits: [], emitted: [] };
  }
};

const record = (app: AppRuntime, initialWindow: number): Recorder => {
  let window = Math.max(0, initialWindow);
  let actor: AnyActor | undefined;
  let runtime: Runtime | null = null;
  let unfollow = () => {};
  let start: Snapshot | null = null;
  let entries: Array<Recorded> = [];
  let ids = 0;
  let line = 0;
  let last: Snapshot | null = null;
  let restoring = false;
  let seeked: {
    readonly step: number | 'start';
    readonly snapshot: Snapshot;
  } | null = null;
  let cursor: { index: number; readonly runtime: Runtime } | null = null;
  const listeners = new Set<() => void>();
  const tell = () => {
    for (const listener of listeners) listener();
  };

  const forget = () => {
    void cursor?.runtime.dispose();
    cursor = null;
  };

  const begin = (from: Snapshot) => {
    start = from;
    last = from;
    entries = [];
    seeked = null;
    line++;
    forget();
  };

  const indexOf = (id: number) => entries.findIndex((one) => one.id === id);

  const kept = (id: number) => {
    const index = indexOf(id);
    if (index < 0)
      throw new RangeError(
        `[@kestack/devtools-kabuki] no entry ${id} is kept: ${entries.length === 0 ? 'none are' : `they run from ${entries[0]!.id} to ${entries.at(-1)!.id}`}`,
      );
    return index;
  };

  const ready = () => {
    sync();
    if (!actor || !start)
      throw new Error(
        `[@kestack/devtools-kabuki] ${app.name} has had no Runtime, so nothing is recorded`,
      );
    return { actor, start };
  };

  const moveTo = (index: number): Runtime => {
    const from = ready();
    if (!cursor || cursor.index > index) {
      forget();
      cursor = {
        index: -1,
        runtime: Runtime.make(from.actor, {
          snapshot: from.start,
          mode: 'snapshot',
        } as never),
      };
    }
    while (cursor.index < index) {
      cursor.index++;
      tryApply(cursor.runtime, entries[cursor.index]!.entry);
    }
    return cursor.runtime;
  };

  const snapshotAt = (id: number | null): Snapshot => {
    const from = ready();
    if (id === null) return from.start;
    const index = kept(id);
    if (index === entries.length - 1 && last) return last;
    return moveTo(index).snapshot;
  };

  const fold = () => {
    const over = entries.length - window;
    if (over <= 0) return;
    const cut = Math.min(entries.length, over + Math.floor(window / 10));
    start = snapshotAt(entries[cut - 1]!.id);
    entries = entries.slice(cut);
    if (cursor && cursor.index >= cut - 1) cursor.index -= cut;
    else forget();
  };

  const played = (batch: ReadonlyArray<Entry>) => {
    if (!runtime) return;
    if (batch.length > 0) {
      for (const entry of batch) entries.push({ id: ids++, entry });
      last = runtime.snapshot;
      fold();
    } else if (!restoring && runtime.snapshot !== last) {
      begin(runtime.snapshot);
    }
    tell();
  };

  const sync = () => {
    if (app.runtime === runtime) return;
    unfollow();
    unfollow = () => {};
    runtime = app.runtime;
    if (!runtime) return;
    actor = runtime.actor;
    begin(runtime.snapshot);
    unfollow = runtime.subscribe(played);
  };

  const recorder: Recorder = {
    app,
    get start() {
      sync();
      return start;
    },
    get entries() {
      sync();
      return entries;
    },
    get head() {
      sync();
      return entries.at(-1)?.id ?? null;
    },
    get line() {
      sync();
      return line;
    },
    get window() {
      return window;
    },
    get seeking() {
      return seeked && app.seeking === seeked.snapshot ? seeked.step : null;
    },
    entry: (id) => {
      sync();
      return entries.find((one) => one.id === id);
    },
    snapshotAt,
    replayed: (id) => {
      ready();
      const index = kept(id);
      const at = moveTo(index - 1);
      const before = at.snapshot;
      const result = tryApply(at, entries[index]!.entry);
      cursor!.index = index;
      return { before, after: at.snapshot, played: result };
    },
    seek: (id) => {
      const snapshot = snapshotAt(id);
      seeked = { step: id ?? 'start', snapshot };
      app.seek(snapshot);
      tell();
    },
    toHead: () => {
      seeked = null;
      app.toHead();
      tell();
    },
    fork: (id) => {
      const snapshot = snapshotAt(id);
      if (!runtime) return;
      const index = id === null ? -1 : kept(id);
      entries = entries.slice(0, index + 1);
      if (cursor && cursor.index > index) forget();
      seeked = null;
      line++;
      restoring = true;
      try {
        app.fork(snapshot);
      } finally {
        restoring = false;
      }
      last = runtime.snapshot;
      tell();
    },
    keep: (next) => {
      window = Math.max(0, next);
      sync();
      if (runtime) fold();
      tell();
    },
    subscribe: (listener) => {
      listeners.add(listener);
      return () => void listeners.delete(listener);
    },
  };

  app.subscribe(() => {
    sync();
    tell();
  });
  sync();
  return recorder;
};
