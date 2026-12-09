import { Context } from 'effect';
import type { Effect } from 'effect';

export class Pages extends Context.Service<
  Pages,
  {
    readonly url: (page: PageOf) => Effect.Effect<string | null>;
  }
>()('Device/service/Pages') {}

export interface PageOf {
  readonly plugin: string;
  readonly computer: string | null;
}
