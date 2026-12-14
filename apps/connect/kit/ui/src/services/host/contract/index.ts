import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type {
  ChatEvent,
  ChatInfo,
  ChoicesComputer,
  LinkAsked,
  LinkGiven,
  Notes,
} from '@kestack/connect-plugin-contract/shared';
import type {
  AnswerApproval,
  CallAsked,
  CallFailed,
  ChatAt,
  ComputersState,
  DownloadPiece,
  Encoded,
  FileAsked,
  FileNotFound,
  FilePart,
  FileToSave,
  HostRefused,
  InstalledPage,
  PageState,
  PhoneDownload,
  PhoneOffers,
  SendChat,
  SettingsPlace,
  SharedLink,
  Storage,
  StartChat,
  Tidied,
  TidyAsked,
  Touch,
} from '@kestack/connect-host-contract';

export class Host extends Context.Service<Host, HostService>()(
  'Accounts/service/Host',
) {}

export interface Note {
  readonly title: string;
  readonly body: string;
}

export interface AgentHost {
  readonly choices: Effect.Effect<ReadonlyArray<ChoicesComputer>, HostRefused>;
  readonly chats: Effect.Effect<ReadonlyArray<ChatInfo>, HostRefused>;
  readonly start: (input: StartChat) => Stream.Stream<ChatEvent, HostRefused>;
  readonly send: (input: SendChat) => Stream.Stream<ChatEvent, HostRefused>;
  readonly open: (input: ChatAt) => Stream.Stream<ChatEvent, HostRefused>;
  readonly respond: (input: AnswerApproval) => Effect.Effect<void, HostRefused>;
  readonly cancel: (input: ChatAt) => Effect.Effect<void, HostRefused>;
  readonly notes: (computer: string) => Effect.Effect<Notes, HostRefused>;
}

export interface HostService {
  readonly computers: Stream.Stream<ComputersState>;
  readonly storage: Effect.Effect<Storage>;
  readonly call: (
    asked: CallAsked,
  ) => Effect.Effect<Encoded, CallFailed | HostRefused>;
  readonly stream: (
    asked: CallAsked,
  ) => Stream.Stream<Encoded, CallFailed | HostRefused>;
  readonly restart: (computer: string) => Effect.Effect<void, HostRefused>;
  readonly readFile: (
    asked: FileAsked,
  ) => Stream.Stream<FilePart, FileNotFound | HostRefused>;
  readonly fileLink: (
    asked: LinkAsked,
  ) => Effect.Effect<LinkGiven, FileNotFound | HostRefused>;
  readonly agent: AgentHost;
  readonly page: Stream.Stream<PageState>;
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
  readonly openLink: (url: string) => Effect.Effect<void, HostRefused>;
  readonly saveFile: (file: FileToSave) => Effect.Effect<void, HostRefused>;
  readonly installed: Stream.Stream<InstalledPage | null>;
  readonly checkForUpdate: Effect.Effect<void, HostRefused>;
  readonly updateNow: Effect.Effect<void, HostRefused>;
  readonly openSettings: (
    place: SettingsPlace,
  ) => Effect.Effect<void, HostRefused>;
  readonly tidy: Stream.Stream<TidyAsked>;
  readonly tidied: (answer: Tidied) => Effect.Effect<void>;
}
