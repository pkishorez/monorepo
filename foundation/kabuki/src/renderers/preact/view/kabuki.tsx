/* @jsxImportSource preact */
import type { ComponentChildren } from 'preact';
import type { AnyActor, Runtime, Snapshot } from '../../../core/index.ts';
import { drawingOf } from '../../../shared/app/index.ts';
import type { Drawing } from '../../../shared/app/index.ts';
import { AppContext } from './draw/index.ts';
import type { ViewOf } from './draw/index.ts';

/** What `<Kabuki>` takes: what to draw, and the View of its root. */
export interface KabukiProps<A> {
  /** A Runtime, drawn as it is now, or a Snapshot, drawn as it is. */
  readonly of: Runtime<A> | Snapshot<A>;
  /** The View of the root Actor. */
  readonly view: ViewOf<A>;
}

export const Drawn = ({
  drawing,
  view: RootView,
}: {
  readonly drawing: Drawing;
  readonly view: ViewOf<any>;
}): ComponentChildren => (
  <AppContext value={drawing}>
    <RootView instance={drawing.runtime.root} />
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
}: KabukiProps<A>): ComponentChildren => (
  <Drawn drawing={drawingOf(view.actor, of)} view={view as ViewOf<any>} />
);
