import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  DownloadPiece,
  HostRefused,
  HostState,
  PhoneDownload,
  PhoneOffers,
  SharedLink,
  Touch,
} from '@kestack/connect-protocol/frame';

export class Host extends Context.Service<Host, HostService>()(
  '@kestack/connect-plugin/Host',
) {}

export interface Note {
  readonly title: string;
  readonly body: string;
}

export interface HostService {
  readonly framed: boolean;
  readonly state: Stream.Stream<HostState>;
  readonly offers: Effect.Effect<PhoneOffers>;
  readonly ready: Effect.Effect<void>;
  readonly setFills: (fills: boolean) => Effect.Effect<void>;
  readonly feel: (touch: Touch) => Effect.Effect<void>;
  readonly notify: (note: Note) => Effect.Effect<void>;
  readonly links: Stream.Stream<SharedLink>;
  readonly takeLink: (id: string) => Effect.Effect<void>;
  readonly downloads: Stream.Stream<ReadonlyArray<PhoneDownload>>;
  readonly download: (input: {
    readonly id: string;
    readonly url: string;
    readonly title: string;
  }) => Effect.Effect<void, HostRefused>;
  readonly readDownload: (input: {
    readonly id: string;
    readonly offset: number;
    readonly length: number;
  }) => Effect.Effect<DownloadPiece, HostRefused>;
  readonly removeDownload: (id: string) => Effect.Effect<void>;
}
