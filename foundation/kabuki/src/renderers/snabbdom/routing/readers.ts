import type { RouterState } from '../../../shared/routing/mount/index.ts';
import type { Routes } from '../../../shared/routing/route/index.ts';
import {
  askBeforeClose,
  register,
} from '../../../shared/routing/router/index.ts';
import type { Blocker, Move } from '../../../shared/routing/router/index.ts';
import { livePart, partOf } from '../view/index.ts';
import type { Self } from '../view/index.ts';
import { frameAt, modelOf } from './frame.ts';

/**
 * The Router, for a View drawn inside a mounted app; the View is drawn again on
 * each move.
 *
 * @example
 * const { route, push } = Router.state<typeof routes>(self);
 */
export const state = <R = Routes<any>>(self: Self): RouterState<R> => {
  const part = partOf(self);
  const frame = frameAt(part, 'Router.state');
  const model = modelOf(frame);
  part.watch(frame.router.subscribe, () => modelOf(frame) !== model);
  return frame.state(model);
};

type When =
  | boolean
  | ((to: { readonly url: string; readonly kind: Move['kind'] }) => boolean);

/**
 * Stops a move while `when` says so, Back and Forward included, until the user
 * says: one for each View, for as long as its drawing asks for it.
 *
 * `proceed` makes the move, `reset` drops it. While `when` is `true`, closing
 * the page asks first.
 */
export const blocker = (self: Self, when: When): Blocker => {
  const part = partOf(self);
  const held = part.keep('blocker', () => ({
    when,
    shown: { state: 'idle' } as Blocker,
  }));
  held.when = when;
  if (!livePart(part)) return held.shown;
  part.once('blocks', () =>
    register({
      when: () => held.when,
      show: (shown) => {
        held.shown = shown;
        part.drawAgain();
      },
    }),
  );
  if (when === true) part.once('asks before closing', askBeforeClose);
  return held.shown;
};
