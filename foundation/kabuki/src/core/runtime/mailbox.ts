import type { Sent, Tagged } from '../actor/index.ts';
import type { Path } from '../snapshot/index.ts';
import type { DataSetEntry, Entry, From } from '../snapshot/index.ts';

export type { Sent } from '../actor/index.ts';

interface Waiting<T> {
  readonly entry: Entry;
  readonly to: T;
  readonly alive?: () => boolean;
  sent?: Sent;
}

export const makeMailbox = <T extends { readonly path: Path }>(
  now: () => number,
  deliver: (entry: Entry, to: T) => 'handled' | 'ignored' | 'dropped',
  drained: () => void,
) => {
  const waiting: Array<Waiting<T>> = [];
  let front = 0;
  let open = true;
  let busy = false;

  const drain = () => {
    if (busy) return;
    busy = true;
    let failed: { readonly error: unknown } | undefined;
    try {
      for (let next = waiting.shift(); next; next = waiting.shift())
        try {
          front = 0;
          if (next.alive && !next.alive()) next.sent = 'refused';
          else {
            const outcome = deliver(next.entry, next.to);
            next.sent = outcome === 'dropped' ? 'refused' : outcome;
          }
        } catch (error) {
          next.sent = 'refused';
          failed ??= { error };
        }
    } finally {
      busy = false;
    }
    drained();
    if (failed) throw failed.error;
  };

  return {
    close: () => {
      open = false;
      waiting.length = 0;
    },
    send: (to: T, message: Tagged, from: From, emittedAt?: number): Sent => {
      if (!open) return 'refused';
      const emitted = emittedAt !== undefined;
      const sent: Waiting<T> = {
        entry: { to: to.path, message, from, at: emitted ? emittedAt : now() },
        to,
      };
      if (emitted) waiting.splice(front++, 0, sent);
      else waiting.push(sent);
      drain();
      return sent.sent ?? 'queued';
    },
    set: (
      to: T,
      data: DataSetEntry['data'],
      from: DataSetEntry['from'],
      alive: () => boolean,
    ): void => {
      if (!open) return;
      waiting.push({
        entry: { to: to.path, data, from, at: now() },
        to,
        alive,
      });
      drain();
    },
    hold: (f: () => void) => {
      const draining = busy;
      busy = true;
      try {
        f();
      } finally {
        busy = draining;
        if (!draining) drain();
      }
    },
  };
};
