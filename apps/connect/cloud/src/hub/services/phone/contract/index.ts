import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  DownloadPiece,
  HostRefused,
  PhoneDownload,
  PhoneOffers,
  SharedLink,
  Touch,
} from '@kestack/connect-protocol/frame';

export class Phone extends Context.Service<
  Phone,
  {
    readonly offers: Effect.Effect<PhoneOffers>;
    readonly state: (at: AppAt) => Stream.Stream<PhoneState>;
    readonly feel: (touch: Touch) => Effect.Effect<void>;
    readonly notify: (
      at: AppAt,
      note: { readonly title: string; readonly body: string },
    ) => Effect.Effect<void>;
    readonly download: (
      at: AppAt,
      input: {
        readonly id: string;
        readonly url: string;
        readonly title: string;
      },
    ) => Effect.Effect<void, HostRefused>;
    readonly readDownload: (
      at: AppAt,
      input: {
        readonly id: string;
        readonly offset: number;
        readonly length: number;
      },
    ) => Effect.Effect<DownloadPiece, HostRefused>;
    readonly removeDownload: (at: AppAt, id: string) => Effect.Effect<void>;
    readonly takeLink: (
      at: AppAt,
      id: string,
    ) => Effect.Effect<void, HostRefused>;
    readonly shared: Stream.Stream<ReadonlyArray<SharedLink>>;
    readonly hand: (link: string, at: AppAt) => Effect.Effect<void>;
    readonly keepAccounts: (keep: ReadonlyArray<string>) => Effect.Effect<void>;
    readonly keepComputers: (
      at: AppAt,
      keep: ReadonlyArray<string>,
    ) => Effect.Effect<void>;
    readonly tapped: Stream.Stream<string>;
    readonly shown: Effect.Effect<void>;
  }
>()('Device/service/Phone') {}

export interface PhoneState {
  readonly offers: PhoneOffers;
  readonly downloads: ReadonlyArray<PhoneDownload>;
  readonly links: ReadonlyArray<SharedLink>;
}

export interface AppAt {
  readonly plugin: string;
  readonly account: string;
}

export type { PhoneOffers, SharedLink, Touch };
