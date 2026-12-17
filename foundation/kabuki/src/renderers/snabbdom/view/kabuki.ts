import type { VNode } from 'snabbdom';
import type { AnyActor, Runtime, Snapshot } from '../../../core/index.ts';
import { drawingOf } from '../../../shared/app/index.ts';
import type { Drawing } from '../../../shared/app/index.ts';
import { DRAWING } from './draw/index.ts';
import type { ViewOf } from './draw/index.ts';
import { part } from './shared/index.ts';
import type { Drawn, Part } from './shared/index.ts';

/** What `Kabuki` takes: what to draw, and the View of its root. */
export interface KabukiProps<A> {
  /** A Runtime, drawn as it is now, or a Snapshot, drawn as it is. */
  readonly of: Runtime<A> | Snapshot<A>;
  /** The View of the root Actor. */
  readonly view: ViewOf<A>;
}

const drawRuntime = (
  part: Part,
  drawing: Drawing,
  view: ViewOf<any>,
): Drawn => {
  part.provide(DRAWING, drawing);
  return view(drawing.runtime.root);
};

export const drawnAs = (drawing: Drawing, view: ViewOf<any>): VNode =>
  part('kabuki-runtime', drawRuntime, [drawing, view]);

/**
 * A Runtime or a Snapshot, drawn: `mount(host, Kabuki({ of: runtime, view }))`.
 *
 * A Runtime is drawn as it runs, and a click Sends to it from its View; a
 * Snapshot is drawn as it is, through a Runtime in `mode: 'snapshot'`, and a
 * click does nothing.
 */
export const Kabuki = <A extends AnyActor>({ of, view }: KabukiProps<A>) =>
  drawnAs(drawingOf(view.actor, of), view as ViewOf<any>);
