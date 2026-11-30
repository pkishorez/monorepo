import { Cause, Effect, Exit } from 'effect';
import type { Scope } from 'effect';
import type { DataDefinition } from '../../actor/index.ts';
import { argsFor, keyFor } from '../../snapshot/index.ts';
import type { Instance } from '../../snapshot/index.ts';
import { stopped } from './host.ts';
import type { Own } from './host.ts';
import type { ReadStatus } from './work.ts';

/*
 * Reads: one per data entry, a Worker the Runtime owns. Each time its
 * Instance's Model, State or Props change, every entry's args give the key
 * it should be read for: a key that stayed leaves its read alone; a key
 * that changed closes the old read's Scope and starts one for the new key.
 * When the Instance stops, its Scope closes every read. A read starts at
 * once, and waits for the Capabilities above it before it runs, as a
 * Worker does. A value it sets goes through the Mailbox, and one set once
 * its read has stopped is let go.
 */

interface Running {
  readonly key: string;
  readonly status: () => ReadStatus;
  readonly stop: () => void;
}

export const makeReads = (
  definitions: Readonly<Record<string, DataDefinition>>,
  own: Own,
  scope: Scope.Scope,
) => {
  const running = new Map<string, Running>();

  const start = (
    name: string,
    definition: DataDefinition,
    key: string,
    args: unknown,
  ): Running => {
    const label = key === '' ? name : `${name}#${key}`;
    /** Its Scope closed: whatever it sets from now on is let go. */
    let closed = false;
    /** Stopped, its key gone: a value it set that waits its turn is let go too. */
    let stopping = false;
    let status: ReadStatus = {
      name,
      key,
      status: 'waiting',
      since: own.now(),
    };
    const alive = () => !stopping;
    const set = (value: unknown) =>
      Effect.sync(() => {
        // An answer for a key no longer read never lands.
        if (closed || stopping) return;
        definition.check(value, `the value data "${name}" was set to`);
        own.keep(name, key, value, alive);
      });
    const ended = (exit: Exit.Exit<unknown>) =>
      Effect.sync(() => {
        closed = true;
        status =
          Exit.isFailure(exit) && !stopped(exit.cause)
            ? {
                ...status,
                status: 'failed',
                failure: Cause.pretty(exit.cause),
              }
            : { ...status, status: 'finished' };
      });
    const fiber = own.fork(
      scope,
      `data ${label}`,
      { kind: 'data', instance: own.address, name },
      Effect.suspend(() => {
        status = { name, key, status: 'running', since: own.now() };
        return Effect.scoped(
          (definition.read({ args, set }) as Effect.Effect<unknown>).pipe(
            Effect.onExit(ended),
          ),
        );
      }),
      // At once, so a read that answers at once lands in the drain that started it.
      { immediate: true, key },
    );
    return {
      key,
      status: () => status,
      stop: () => {
        stopping = true;
        fiber.interruptUnsafe();
      },
    };
  };

  return {
    /** Start a read for each entry whose key changed, closing the one it had. */
    sync: ({ model, state, props }: Instance) => {
      const held = { model, state, props };
      for (const [name, definition] of Object.entries(definitions)) {
        const key = keyFor(definition, held, name);
        const live = running.get(name);
        if (live?.key === key) continue;
        live?.stop();
        running.set(
          name,
          start(name, definition, key, argsFor(definition, held)),
        );
      }
    },
    statuses: (): ReadonlyArray<ReadStatus> =>
      [...running.values()].map((read) => read.status()),
  };
};
