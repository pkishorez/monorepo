import { Context } from 'effect';

/**
 * What the Router tells the pages below it about how it moves, beside
 * Navigation: how long it holds a move, so a page's `data.loader` takes an
 * answer the move waited for as it is.
 */
export class Moving extends Context.Service<
  Moving,
  {
    /** How long, in milliseconds, a move waits for its pages: the Router's `delay`. */
    readonly delay: number;
  }
>()('@kestack/kabuki/routing/Moving') {}
