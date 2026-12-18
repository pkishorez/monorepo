import { Context, Data } from 'effect';
import type { Effect } from 'effect';

export class TodosServerUnreachable extends Data.TaggedError(
  'TodosServerUnreachable',
)<{}> {}

export class TodosServer extends Context.Service<
  TodosServer,
  { readonly about: Effect.Effect<About, TodosServerUnreachable> }
>()('App/service/TodosServer') {}

export interface About {
  readonly name: string;
  readonly version: string;
  readonly description: string;
}
