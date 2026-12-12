import type { ReactNode } from 'react';
import type { AnyActor, Address, Snapshot, Runtime } from '../core/index.ts';
import { makeDrawn } from './drawn.ts';
import { AppContext } from './draw/index.ts';
import type { DrawnApp, Handle, ViewOf } from './draw/index.ts';

/** What `<Kabuki>` takes: what to draw, and the View of its root. */
export interface KabukiProps<A> {
  /** A Runtime, drawn as it is now, or a Snapshot, drawn as it is. */
  readonly of: Runtime<A> | Snapshot<A>;
  /** The View of the root Actor. */
  readonly view: ViewOf<A>;
}

const isRuntime = (of: Runtime<any> | Snapshot<any>): of is Runtime<any> =>
  'follow' in of;

const drawings = new WeakMap<object, DrawnApp>();

const drawingOf = (
  of: Runtime<any> | Snapshot<any>,
  actor: AnyActor,
): DrawnApp => {
  let drawn = drawings.get(of);
  if (drawn) return drawn;
  if (isRuntime(of)) {
    const served = of.snapshot;
    drawn = makeDrawn(
      of.actor.definition,
      () => of.snapshot,
      () => served,
      (address, message) => {
        of.at(address)?.send(message as never, {
          kind: 'view',
          instance: address,
        });
      },
      (listener) => of.subscribe(listener),
    );
  } else {
    drawn = makeDrawn(
      actor.definition,
      () => of,
      () => of,
      () => {},
      () => () => {},
      () => false,
    );
  }
  drawings.set(of, drawn);
  return drawn;
};

const roots = new WeakMap<object, Handle<AnyActor>>();

export const rootOf = <A extends AnyActor>(actor: A): Handle<A> => {
  let root = roots.get(actor);
  if (!root) roots.set(actor, (root = { address: actor.name as Address }));
  return root as Handle<A>;
};

/**
 * A Runtime or a Snapshot, drawn: `<Kabuki of={runtime} view={AppView} />`.
 *
 * A Runtime is the running app, and a click Sends to it from its View; a
 * Snapshot, `<Kabuki of={snapshot} … />`, is drawn as it is, and a click does
 * nothing.
 */
export const Kabuki = <A extends AnyActor>({
  of,
  view: RootView,
}: KabukiProps<A>): ReactNode => (
  <AppContext value={drawingOf(of, RootView.actor)}>
    <RootView instance={rootOf(RootView.actor)} />
  </AppContext>
);
