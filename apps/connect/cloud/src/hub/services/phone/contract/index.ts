import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  PhoneAnswer,
  PhoneAsk,
  PhoneNews,
  PhoneOffers,
  SharedLink,
  Touch,
} from '@kestack/connect-protocol/forward';

export class Phone extends Context.Service<
  Phone,
  {
    readonly offers: Effect.Effect<PhoneOffers>;
    readonly answer: (at: AppAt, ask: PhoneAsk) => Effect.Effect<PhoneAnswer>;
    readonly news: (at: AppAt) => Stream.Stream<PhoneNews>;
    readonly feel: (touch: Touch) => Effect.Effect<void>;
    readonly shared: Stream.Stream<ReadonlyArray<SharedLink>>;
    readonly hand: (link: string, at: AppAt) => Effect.Effect<void>;
    readonly keepAccounts: (keep: ReadonlyArray<string>) => Effect.Effect<void>;
    readonly keepComputers: (
      at: AppAt,
      keep: ReadonlyArray<string>,
    ) => Effect.Effect<void>;
    readonly tapped: Stream.Stream<string>;
  }
>()('Device/service/Phone') {}

export interface AppAt {
  readonly plugin: string;
  readonly account: string;
}

export type { PhoneOffers, SharedLink, Touch };
