import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  ChatEvent,
  ChatInfo,
  ChoicesComputer,
  Notes,
} from '@kestack/connect-protocol/agent';
import type {
  AgentOfChat,
  AgentRespond,
  AgentSend,
  AgentStart,
  DownloadPiece,
  HostRefused,
  HostState,
  InstalledPage,
  PhoneDownload,
  PhoneOffers,
  SettingsPlace,
  SharedLink,
  Touch,
} from '@kestack/connect-protocol/frame';
import type { PageAt } from '@kestack/connect-protocol/forward';

export class Host extends Context.Service<Host, HostService>()(
  '@kestack/connect-plugin/Host',
) {}

export type DoorFetch = (path: string, init?: RequestInit) => Promise<Response>;

export interface Note {
  readonly title: string;
  readonly body: string;
}

export interface AgentHost {
  readonly choices: Effect.Effect<ReadonlyArray<ChoicesComputer>, HostRefused>;
  readonly chats: Effect.Effect<ReadonlyArray<ChatInfo>, HostRefused>;
  readonly start: (input: AgentStart) => Stream.Stream<ChatEvent, HostRefused>;
  readonly send: (input: AgentSend) => Stream.Stream<ChatEvent, HostRefused>;
  readonly open: (input: AgentOfChat) => Stream.Stream<ChatEvent, HostRefused>;
  readonly respond: (input: AgentRespond) => Effect.Effect<void, HostRefused>;
  readonly cancel: (input: AgentOfChat) => Effect.Effect<void, HostRefused>;
  readonly notes: (computer: string) => Effect.Effect<Notes, HostRefused>;
}

export interface HostService {
  readonly agent: AgentHost;
  readonly framed: boolean;
  readonly fetch: DoorFetch;
  readonly page: Effect.Effect<PageAt | null>;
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
  readonly installed: Stream.Stream<InstalledPage | null>;
  readonly checkForUpdate: Effect.Effect<void, HostRefused>;
  readonly updateNow: Effect.Effect<void, HostRefused>;
  readonly openSettings: (
    place: SettingsPlace,
  ) => Effect.Effect<void, HostRefused>;
}
