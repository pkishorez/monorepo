import { Context } from 'effect';

export class Moving extends Context.Service<
  Moving,
  {
    readonly delay: number;
  }
>()('@kestack/kabuki/routing/Moving') {}
