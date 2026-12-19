import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { CheckedAbout } from '@kestack/connect-contracts/compatibility';

export class ConnectUiUnreachable extends Data.TaggedError(
  'ConnectUiUnreachable',
)<{}> {}

export class ConnectUi extends Context.Service<
  ConnectUi,
  { readonly about: Effect.Effect<CheckedAbout, ConnectUiUnreachable> }
>()('App/service/ConnectUi') {}
