import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { CheckedAbout } from '@kestack/connect-contracts/compatibility';

export class ConnectServerUnreachable extends Data.TaggedError(
  'ConnectServerUnreachable',
)<{}> {}

export class ConnectServer extends Context.Service<
  ConnectServer,
  { readonly about: Effect.Effect<CheckedAbout, ConnectServerUnreachable> }
>()('App/service/ConnectServer') {}
