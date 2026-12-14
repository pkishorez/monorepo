import { Context, type Effect } from 'effect';
import type { Entry } from '../../../../../actions.ts';

export class Log extends Context.Service<
  Log,
  { readonly record: (entry: Entry) => Effect.Effect<void> }
>()('Director/capability/Log') {}
