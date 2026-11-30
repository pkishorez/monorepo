import { Context } from 'effect';

/**
 * What the Router tells the pages below it about how it moves, beside
 * Navigation: how long it holds a move, so a page's `data.loader` takes an
 * answer the move waited for as it is; and how long a loading screen stays
 * at least once drawn, so it holds its first answer back until then.
 */
export class Moving extends Context.Service<
  Moving,
  {
    /** How long, in milliseconds, a move waits for its pages: the Router's `delay`. */
    readonly delay: number;
    /** How long, in milliseconds, a page's loading screen stays at least: the Router's `minimum`. */
    readonly minimum: number;
  }
>()('@kestack/kabuki/routing/Moving') {}
