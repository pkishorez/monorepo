import { Runtime } from '../../../core/index.ts';
import type { AnyActor, Snapshot } from '../../../core/index.ts';

/** The app a View is drawn in: the Runtime, and whether it is drawn as it is now. */
export interface Drawing {
  readonly runtime: Runtime<any>;
  /** Whether it is the app as it is now, not a past Snapshot. */
  readonly live: boolean;
  /** The View its root is drawn with, in place of the app's: an Actor opened alone. */
  readonly view?: unknown;
}

const isRuntime = (of: Runtime<any> | Snapshot<any>): of is Runtime<any> =>
  'restore' in of;

const past = new WeakMap<object, Runtime<any>>();

const runtimeOf = (actor: AnyActor, snapshot: Snapshot): Runtime<any> => {
  let runtime = past.get(snapshot);
  if (!runtime)
    past.set(
      snapshot,
      (runtime = Runtime.make(actor, { snapshot, mode: 'snapshot' })),
    );
  return runtime;
};

const drawings = new WeakMap<object, Drawing>();

export const drawingOf = (
  actor: AnyActor,
  of: Runtime<any> | Snapshot<any>,
  view?: unknown,
): Drawing => {
  const runtime = isRuntime(of) ? of : runtimeOf(actor, of as Snapshot);
  let drawing = drawings.get(runtime);
  if (!drawing)
    drawings.set(
      runtime,
      (drawing = {
        runtime,
        live: runtime.mode === 'live',
        ...(view === undefined ? {} : { view }),
      }),
    );
  return drawing;
};
