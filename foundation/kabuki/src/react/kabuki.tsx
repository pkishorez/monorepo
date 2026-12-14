import type { ReactNode } from 'react';
import { Runtime } from '../core/index.ts';
import type { AnyActor, Snapshot } from '../core/index.ts';
import { AppContext } from './draw/index.ts';
import type { Drawing, ViewOf } from './draw/index.ts';

/** What `<Kabuki>` takes: what to draw, and the View of its root. */
export interface KabukiProps<A> {
  /** A Runtime, drawn as it is now, or a Snapshot, drawn as it is. */
  readonly of: Runtime<A> | Snapshot<A>;
  /** The View of the root Actor. */
  readonly view: ViewOf<A>;
}

const isRuntime = (of: Runtime<any> | Snapshot<any>): of is Runtime<any> =>
  'restore' in of;

const shown = new WeakMap<object, Runtime<any>>();

export const runtimeOf = <A extends AnyActor>(
  actor: A,
  snapshot: Snapshot<A>,
): Runtime<A> => {
  let runtime = shown.get(snapshot);
  if (!runtime)
    shown.set(
      snapshot,
      (runtime = Runtime.make(actor as AnyActor, {
        snapshot: snapshot as Snapshot,
        mode: 'snapshot',
      })),
    );
  return runtime as Runtime<A>;
};

const drawings = new WeakMap<object, Drawing>();

export const drawingOf = (runtime: Runtime<any>, live: boolean): Drawing => {
  const known = drawings.get(runtime);
  if (known?.live === live) return known;
  const drawing = { runtime, live };
  drawings.set(runtime, drawing);
  return drawing;
};

export const Drawn = ({
  runtime,
  live,
  view: RootView,
}: {
  readonly runtime: Runtime<any>;
  readonly live: boolean;
  readonly view: ViewOf<any>;
}): ReactNode => (
  <AppContext value={drawingOf(runtime, live)}>
    <RootView instance={runtime.root} />
  </AppContext>
);

/**
 * A Runtime or a Snapshot, drawn: `<Kabuki of={runtime} view={AppView} />`.
 *
 * A Runtime is drawn as it runs, and a click Sends to it from its View; a
 * Snapshot, `<Kabuki of={snapshot} … />`, is drawn as it is, through a Runtime
 * in `mode: 'snapshot'`, and a click does nothing.
 */
export const Kabuki = <A extends AnyActor>({
  of,
  view,
}: KabukiProps<A>): ReactNode => {
  const runtime: Runtime<any> = isRuntime(of)
    ? of
    : runtimeOf(view.actor, of as Snapshot<A>);
  return (
    <Drawn
      runtime={runtime}
      live={runtime.mode === 'live'}
      view={view as ViewOf<any>}
    />
  );
};
