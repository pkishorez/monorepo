import { Effect, Queue, Stream } from 'effect';
import type { Entity } from '../../../core/index.js';
import type { Channel } from './contract.js';

type Heard = (entities: ReadonlyArray<Entity<any>>) => void;

/**
 * A Channel over a way to reach other listeners: `send` passes a write on to
 * everyone else, and `receive` is called with what they wrote. Listeners
 * here hear their own writes at once, as `sharedBroadcaster` does. Once
 * closed it passes nothing on: a write that commits as its Instance closes
 * is not a failure, and a closed BroadcastChannel throws.
 */
export const channelOver = (link: {
  readonly send: (entities: ReadonlyArray<Entity<any>>) => void;
  readonly receive: (heard: Heard) => void;
  readonly close: () => void;
}): Channel => {
  const listeners = new Set<Heard>();
  let closed = false;
  const tell = (entities: ReadonlyArray<Entity<any>>) => {
    for (const heard of listeners) heard(entities);
  };
  link.receive(tell);
  const listen = (heard: Heard) => {
    listeners.add(heard);
    return () => void listeners.delete(heard);
  };
  return {
    broadcaster: {
      broadcast: (values) => {
        if (closed) return;
        tell(values);
        link.send(values);
      },
      changes: Stream.callback<Entity<any>>((queue) =>
        Effect.acquireRelease(
          Effect.sync(() =>
            listen((entities) => {
              for (const entity of entities) Queue.offerUnsafe(queue, entity);
            }),
          ),
          (stop) => Effect.sync(stop),
        ),
      ),
    },
    listen,
    close: () => {
      if (closed) return;
      closed = true;
      listeners.clear();
      link.close();
    },
  };
};
