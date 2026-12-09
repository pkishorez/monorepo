import { Context, Schema } from 'effect';
import type { Effect, Stream } from 'effect';
import type { Wire } from '@kestack/std-toolkit/replica';
import type {
  Envelope,
  HandleNotFound,
  Inbox,
  LinkNotFound,
  Me,
  Places,
  Profile,
  Spot,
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
      author: Author,
      draft: Draft,
    ) => Effect.Effect<Wire, VaultUnavailable>;
    readonly remove: (
      account: string,
      id: string,
    ) => Effect.Effect<Wire, VaultUnavailable>;
    readonly me: (author: Author) => Effect.Effect<Me, VaultUnavailable>;
    readonly open: (
      link: string,
    ) => Effect.Effect<Envelope, VaultUnavailable | LinkNotFound>;
    readonly profile: (
      handle: string,
    ) => Effect.Effect<Profile, VaultUnavailable | HandleNotFound>;
    readonly inbox: (reader: Author) => Stream.Stream<Inbox, VaultUnavailable>;
    readonly answer: (
      reader: Author,
      answer: Answer,
    ) => Effect.Effect<void, VaultUnavailable>;
    readonly share: (
      author: Author,
      share: Share,
    ) => Effect.Effect<void, VaultUnavailable>;
    readonly places: (
      reader: Author,
      pace: Pace,
    ) => Stream.Stream<Places, VaultUnavailable>;
    readonly move: (
      author: Author,
      spot: Spot,
    ) => Effect.Effect<void, VaultUnavailable>;
  }
>()('JustInCase/service/Vault') {}

export interface Draft {
  readonly id: string | null;
  readonly to: string;
  readonly body: string;
  readonly opensAt: number;
  readonly public: boolean;
  readonly recipients: ReadonlyArray<string>;
}

export interface Answer {
  readonly from: string;
  readonly accept: boolean;
}

export interface Share {
  readonly email: string;
  readonly location: boolean;
}

export type Pace = 'live' | 'calm';

export interface Author {
  readonly account: string;
  readonly name: string;
  readonly email: string;
}
