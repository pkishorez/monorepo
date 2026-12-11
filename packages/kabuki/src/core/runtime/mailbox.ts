import type { Sent, Tagged } from '../actor/index.ts';
import type { Address, DataSetEntry, Entry, From } from '../snapshot/index.ts';

export type { Sent } from '../actor/index.ts';

type Waiting =
  | {
      readonly entry: Entry;
      readonly alive?: () => boolean;
      sent?: Sent;
    }
  | { readonly task: () => void };

export const makeMailbox = (
  now: () => number,
  deliver: (entry: Entry) => 'handled' | 'ignored' | 'dropped',
  drained: () => void,
) => {
  const waiting: Array<Waiting> = [];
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
          if ('task' in next) next.task();
          else if (next.alive && !next.alive()) next.sent = 'refused';
          else {
            const outcome = deliver(next.entry);
            next.sent = outcome === 'dropped' ? 'refused' : outcome;
          }
        } catch (error) {
          if ('entry' in next) next.sent = 'refused';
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
    send: (
      to: Address,
      message: Tagged,
      from: From,
      emittedAt?: number,
    ): Sent => {
      if (!open) return 'refused';
      const next = emittedAt !== undefined;
      const sent: Waiting = {
        entry: { to, message, from, at: next ? emittedAt : now() },
      };
      if (next) waiting.splice(front++, 0, sent);
      else waiting.push(sent);
      drain();
      return sent.sent ?? 'queued';
    },
    set: (
      to: Address,
      data: DataSetEntry['data'],
      from: DataSetEntry['from'],
      alive: () => boolean,
    ): void => {
      if (!open) return;
      waiting.push({ entry: { to, data, from, at: now() }, alive });
      drain();
    },
    run: (task: () => void) => {
      if (!open) return;
      waiting.push({ task });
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
