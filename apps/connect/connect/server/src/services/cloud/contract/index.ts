import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { CheckedAbout } from '@kestack/connect-contracts/compatibility';

export class CloudUnreachable extends Data.TaggedError(
  'CloudUnreachable',
)<{}> {}

export class Cloud extends Context.Service<
  Cloud,
  { readonly about: Effect.Effect<CheckedAbout, CloudUnreachable> }
>()('Server/service/Cloud') {}
