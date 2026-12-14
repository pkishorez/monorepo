import { Effect } from 'effect';

export type LockMode = 'shared' | 'exclusive';

export type Release = () => void;

export interface Locks {
  readonly take: (
    name: string,
    mode: LockMode,
    wait: boolean,
  ) => Effect.Effect<Release | null>;
}

export interface LockManagerLike {
  readonly request: (
    name: string,
    options: {
      readonly mode: LockMode;
      readonly ifAvailable?: boolean;
      readonly signal?: AbortSignal;
    },
    callback: (lock: unknown) => Promise<void>,
  ) => Promise<unknown>;
}

interface Waiter {
  readonly mode: LockMode;
  readonly grant: () => void;
}

interface State {
  shared: number;
  exclusive: boolean;
  readonly queue: Array<Waiter>;
}

export const inProcessLocks = (): Locks => {
  const states = new Map<string, State>();

  const stateOf = (name: string): State => {
    let state = states.get(name);
    if (state === undefined) {
      state = { shared: 0, exclusive: false, queue: [] };
      states.set(name, state);
    }
    return state;
  };

  const free = (state: State, mode: LockMode) =>
    mode === 'exclusive'
      ? !state.exclusive && state.shared === 0
      : !state.exclusive;

  const forget = (name: string, state: State) => {
    if (!state.exclusive && state.shared === 0 && state.queue.length === 0)
      states.delete(name);
  };

  const drain = (name: string, state: State) => {
    while (state.queue.length > 0 && free(state, state.queue[0]!.mode))
      state.queue.shift()!.grant();
    forget(name, state);
  };

  const hold = (name: string, state: State, mode: LockMode): Release => {
    if (mode === 'exclusive') state.exclusive = true;
    else state.shared++;
    let released = false;
    return () => {
      if (released) return;
      released = true;
      if (mode === 'exclusive') state.exclusive = false;
      else state.shared--;
      drain(name, state);
    };
  };

  return {
    take: (name, mode, wait) =>
      Effect.callback<Release | null>((resume) => {
        const state = stateOf(name);
        if (state.queue.length === 0 && free(state, mode))
          return resume(Effect.succeed(hold(name, state, mode)));
        if (!wait) {
          forget(name, state);
          return resume(Effect.succeed(null));
        }
        const waiter: Waiter = {
          mode,
          grant: () => resume(Effect.succeed(hold(name, state, mode))),
        };
        state.queue.push(waiter);
        return Effect.sync(() => {
          const at = state.queue.indexOf(waiter);
          if (at >= 0) state.queue.splice(at, 1);
          drain(name, state);
        });
      }),
  };
};

export const webLocks = (manager: LockManagerLike): Locks => ({
  take: (name, mode, wait) =>
    Effect.callback<Release | null>((resume, signal) => {
      let cancelled = false;
      let acquired = false;
      let release: Release = () => {};
      const held = new Promise<void>((resolve) => {
        release = () => resolve();
      });
      manager
        .request(
          name,
          wait ? { mode, signal } : { mode, ifAvailable: true },
          async (lock) => {
            if (cancelled) return;
            if (lock === null) return resume(Effect.succeed(null));
            acquired = true;
            resume(Effect.succeed(release));
            await held;
          },
        )
        .catch((error: unknown) => {
          if (!acquired && !cancelled) resume(Effect.die(error));
        });
      return Effect.sync(() => {
        cancelled = true;
        if (acquired) release();
      });
    }),
});

export const browserLocks = (): LockManagerLike | undefined =>
  (globalThis as { readonly navigator?: { readonly locks?: LockManagerLike } })
    .navigator?.locks;
