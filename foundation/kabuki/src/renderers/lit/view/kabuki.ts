import type { TemplateResult } from 'lit-html';
import type { AnyActor, Runtime, Snapshot } from '../../../core/index.ts';
import { drawingOf } from '../../../shared/app/index.ts';
import type { Drawing, OnLazyView } from '../../../shared/app/index.ts';
import { apps } from './draw/index.ts';
import type { ViewOf } from './draw/index.ts';

/** What `Kabuki` takes: what to draw, and the View of its root. */
export interface KabukiProps<A> {
  /** A Runtime, drawn as it is now, or a Snapshot, drawn as it is. */
  readonly of: Runtime<A> | Snapshot<A>;
  /** The View of the root Actor. */
  readonly view: ViewOf<A>;
}

export const drawRoot = (
  view: ViewOf<any>,
  { runtime, live }: Drawing,
  told: {
    readonly fallback?: unknown;
    readonly onLazyView?: OnLazyView | undefined;
  } = {},
): TemplateResult => {
  apps.set(runtime.root, { live, ...told });
  return view(runtime.root);
};

/**
 * A Runtime or a Snapshot, drawn: `${Kabuki({ of: runtime, view: AppView })}`.
 *
 * A Runtime is drawn as it runs, and a click Sends to it from its View; a
 * Snapshot is drawn as it is, through a Runtime in `mode: 'snapshot'`, and a
 * click does nothing.
 */
export const Kabuki = <A extends AnyActor>({
  of,
  view,
}: KabukiProps<A>): TemplateResult =>
  drawRoot(view as ViewOf<any>, drawingOf(view.actor, of));
