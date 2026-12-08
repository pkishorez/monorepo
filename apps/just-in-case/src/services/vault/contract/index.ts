import { Context, Schema } from 'effect';
import type { Effect, Stream } from 'effect';
import type { Wire } from '@kestack/std-toolkit/replica';
import type {
  Envelope,
  LinkNotFound,
  Pulse,
  WaitDays,
} from '../../../server/rpc/contract/index.ts';

export class VaultUnavailable extends Schema.TaggedError<VaultUnavailable>()(
  'VaultUnavailable',
  { reason: Schema.String },
) {}

export class Vault extends Context.Service<
  Vault,
  {
    readonly letters: (
      account: string,
      after: Wire | null,
    ) => Stream.Stream<ReadonlyArray<Wire>, VaultUnavailable>;
    readonly save: (
      account: string,
      draft: Draft,
    ) => Effect.Effect<Wire, VaultUnavailable>;
    readonly remove: (
      account: string,
      id: string,
    ) => Effect.Effect<Wire, VaultUnavailable>;
    readonly pulse: (
      account: string,
    ) => Stream.Stream<Pulse | null, VaultUnavailable>;
    readonly checkIn: (
      author: Author,
    ) => Effect.Effect<Pulse, VaultUnavailable>;
    readonly setWait: (
      account: string,
      waitDays: WaitDays,
    ) => Effect.Effect<Pulse, VaultUnavailable>;
    readonly open: (
      link: string,
    ) => Effect.Effect<Envelope, VaultUnavailable | LinkNotFound>;
  }
>()('JustInCase/service/Vault') {}

export interface Draft {
  readonly id: string | null;
  readonly to: string;
  readonly body: string;
}

export interface Author {
  readonly account: string;
  readonly name: string;
}
