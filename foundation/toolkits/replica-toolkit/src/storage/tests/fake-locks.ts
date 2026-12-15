import type { LockManagerLike, LockMode } from '../tabs/index.js';

interface Waiting {
  readonly mode: LockMode;
  readonly grant: () => void;
}

interface State {
  shared: number;
  exclusive: boolean;
  readonly queue: Array<Waiting>;
}

export interface FakeLockManager extends LockManagerLike {
  readonly held: () => number;
}

export const asyncLockManager = (delay = 2): FakeLockManager => {
  const states = new Map<string, State>();
  let held = 0;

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

  const drain = (state: State) => {
    while (state.queue.length > 0 && free(state, state.queue[0]!.mode))
      state.queue.shift()!.grant();
  };

  return {
    held: () => held,
    request: (name, options, callback) =>
      new Promise<unknown>((resolve, reject) => {
        const state = stateOf(name);
        const { mode, signal } = options;
        const grant = () => {
          if (mode === 'exclusive') state.exclusive = true;
          else state.shared++;
          held++;
          const done = () => {
            if (mode === 'exclusive') state.exclusive = false;
            else state.shared--;
            held--;
            drain(state);
          };
          setTimeout(() => {
            callback({ name, mode }).then(
              (value) => {
                done();
                resolve(value);
              },
              (error: unknown) => {
                done();
                reject(error);
              },
            );
          }, delay);
        };
        if (state.queue.length === 0 && free(state, mode)) return grant();
        if (options.ifAvailable === true) {
          setTimeout(() => {
            callback(null).then(resolve, reject);
          }, delay);
          return;
        }
        if (signal?.aborted === true)
          return reject(new Error('AbortError: the request was aborted'));
        const waiting: Waiting = { mode, grant };
        state.queue.push(waiting);
        signal?.addEventListener('abort', () => {
          const at = state.queue.indexOf(waiting);
          if (at < 0) return;
          state.queue.splice(at, 1);
          drain(state);
          reject(new Error('AbortError: the request was aborted'));
        });
      }),
  };
};
