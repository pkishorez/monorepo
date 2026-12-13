import { Effect, Schema, Stream } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import {
  ApprovalId,
  ChatEvent,
  ChatId,
  ChatInfo,
  ChatText,
  ChoicesComputer,
  ModelChoice,
  Notes,
} from '../shared/index.js';

export const Touch = Schema.Literals([
  'tick',
  'tap',
  'snap',
  'success',
  'warning',
  'failure',
]);
export type Touch = typeof Touch.Type;

const Id = Schema.String.check(Schema.isMinLength(1), Schema.isMaxLength(512));

export const Insets = Schema.Struct({
  top: Schema.Finite,
  right: Schema.Finite,
  bottom: Schema.Finite,
  left: Schema.Finite,
});
export type Insets = typeof Insets.Type;

export const zeroInsets: Insets = { top: 0, right: 0, bottom: 0, left: 0 };

export const PhoneOffers = Schema.Struct({
  feel: Schema.Boolean,
  notify: Schema.Boolean,
  download: Schema.Boolean,
  links: Schema.Boolean,
});
export type PhoneOffers = typeof PhoneOffers.Type;

export const noPhone: PhoneOffers = {
  feel: false,
  notify: false,
  download: false,
  links: false,
};

export const PhoneDownload = Schema.Struct({
  id: Id,
  state: Schema.Literals([
    'queued',
    'running',
    'paused',
    'done',
    'failed',
    'cancelled',
  ]),
  received: Schema.Finite,
  total: Schema.NullOr(Schema.Finite),
  error: Schema.NullOr(Schema.String),
});
export type PhoneDownload = typeof PhoneDownload.Type;

export const SharedLink = Schema.Struct({
  id: Id,
  url: Schema.String.check(Schema.isMaxLength(8192)),
  at: Schema.Finite,
});
export type SharedLink = typeof SharedLink.Type;

export const HostPage = Schema.Struct({
  stage: Schema.NullOr(Schema.String),
  plugin: Schema.String,
  zone: Schema.String,
});
export type HostPage = typeof HostPage.Type;

export const Calls = Schema.Literals(['direct', 'relay']);
export type Calls = typeof Calls.Type;

export const InstalledPage = Schema.Struct({
  version: Schema.String,
  installedAt: Schema.Finite,
  newer: Schema.NullOr(Schema.String),
  busy: Schema.NullOr(Schema.Literals(['checking', 'updating'])),
  failed: Schema.NullOr(Schema.String),
});
export type InstalledPage = typeof InstalledPage.Type;

export const HostState = Schema.Struct({
  insets: Insets,
  screen: Schema.optionalKey(Insets),
  offers: PhoneOffers,
  downloads: Schema.Array(PhoneDownload),
  links: Schema.Array(SharedLink),
  account: Schema.optionalKey(Schema.String),
  page: Schema.optionalKey(Schema.NullOr(HostPage)),
  calls: Schema.optionalKey(Calls),
  installed: Schema.optionalKey(Schema.NullOr(InstalledPage)),
});
export type HostState = typeof HostState.Type;

export const DownloadPiece = Schema.Struct({
  bytes: Schema.Uint8Array,
  eof: Schema.Boolean,
});
export type DownloadPiece = typeof DownloadPiece.Type;

const DOOR_PATH = /^\/(?:c|connect)\/[^\\]*$/;

export const isDoorPath = (path: string) =>
  path.length <= 8192 &&
  DOOR_PATH.test(path) &&
  !path.includes('//') &&
  !path
    .split(/[?#]/, 1)[0]!
    .split('/')
    .some((part) => part === '.' || part === '..' || /%2e|%2f|%5c/i.test(part));

export const DoorPath = Schema.String.check(
  Schema.makeFilter((path: string) => isDoorPath(path), {
    expected: 'a path on the page’s own door, under /c/ or /connect/',
  }),
);

const Header = Schema.Record(Schema.String, Schema.String);

export const FetchAsked = Schema.Struct({
  method: Schema.String.check(Schema.isPattern(/^[A-Z]{1,16}$/)),
  path: DoorPath,
  headers: Header,
  body: Schema.optionalKey(Schema.Uint8Array),
});
export type FetchAsked = typeof FetchAsked.Type;

export const FetchPart = Schema.Union([
  Schema.TaggedStruct('Head', {
    status: Schema.Int.check(
      Schema.isGreaterThanOrEqualTo(200),
      Schema.isLessThanOrEqualTo(599),
    ),
    headers: Header,
  }),
  Schema.TaggedStruct('Bytes', { bytes: Schema.Uint8Array }),
]);
export type FetchPart = typeof FetchPart.Type;

export class HostRefused extends Schema.TaggedError<HostRefused>()(
  'HostRefused',
  { why: Schema.String },
) {}

export const AgentStart = Schema.Struct({
  computer: Id,
  target: Id,
  model: ModelChoice,
  text: ChatText,
});
export type AgentStart = typeof AgentStart.Type;

export const AgentOfChat = Schema.Struct({ computer: Id, chat: ChatId });
export type AgentOfChat = typeof AgentOfChat.Type;

export const AgentSend = Schema.Struct({
  ...AgentOfChat.fields,
  text: ChatText,
  model: Schema.optionalKey(ModelChoice),
});
export type AgentSend = typeof AgentSend.Type;

export const AgentRespond = Schema.Struct({
  ...AgentOfChat.fields,
  approval: ApprovalId,
  approve: Schema.Boolean,
});
export type AgentRespond = typeof AgentRespond.Type;

export const SettingsPlace = Schema.Literals(['computers']);
export type SettingsPlace = typeof SettingsPlace.Type;

export const HostRpc = RpcGroup.make(
  Rpc.make('Watch', {
    success: HostState,
    stream: true,
  }),
  Rpc.make('Ready', {
    success: Schema.Void,
  }),
  Rpc.make('SetFills', {
    payload: { fills: Schema.Boolean },
    success: Schema.Void,
  }),
  Rpc.make('Feel', {
    payload: { touch: Touch },
    success: Schema.Void,
  }),
  Rpc.make('Notify', {
    payload: {
      title: Schema.String.check(Schema.isMaxLength(200)),
      body: Schema.String.check(Schema.isMaxLength(1000)),
    },
    success: Schema.Void,
  }),
  Rpc.make('Download', {
    payload: {
      id: Id,
      url: Schema.String.check(Schema.isMaxLength(8192)),
      title: Schema.String.check(Schema.isMaxLength(200)),
    },
    success: Schema.Void,
    error: HostRefused,
  }),
  Rpc.make('ReadDownload', {
    payload: {
      id: Id,
      offset: Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0)),
      length: Schema.Finite.check(
        Schema.isGreaterThan(0),
        Schema.isLessThanOrEqualTo(8 * 1024 * 1024),
      ),
    },
    success: DownloadPiece,
    error: HostRefused,
  }),
  Rpc.make('RemoveDownload', {
    payload: { id: Id },
    success: Schema.Void,
  }),
  Rpc.make('TakeLink', {
    payload: { id: Id },
    success: Schema.Void,
    error: HostRefused,
  }),
  Rpc.make('Fetch', {
    payload: FetchAsked,
    success: FetchPart,
    error: HostRefused,
    stream: true,
  }),
  Rpc.make('CheckForUpdate', {
    success: Schema.Void,
    error: HostRefused,
  }),
  Rpc.make('UpdateNow', {
    success: Schema.Void,
    error: HostRefused,
  }),
  Rpc.make('OpenSettings', {
    payload: { place: SettingsPlace },
    success: Schema.Void,
    error: HostRefused,
  }),
  Rpc.make('AgentChoices', {
    success: Schema.Array(ChoicesComputer),
    error: HostRefused,
  }),
  Rpc.make('AgentChats', {
    success: Schema.Array(ChatInfo),
    error: HostRefused,
  }),
  Rpc.make('AgentStart', {
    payload: AgentStart,
    success: ChatEvent,
    error: HostRefused,
    stream: true,
  }),
  Rpc.make('AgentSend', {
    payload: AgentSend,
    success: ChatEvent,
    error: HostRefused,
    stream: true,
  }),
  Rpc.make('AgentOpen', {
    payload: AgentOfChat,
    success: ChatEvent,
    error: HostRefused,
    stream: true,
  }),
  Rpc.make('AgentRespond', {
    payload: AgentRespond,
    success: Schema.Void,
    error: HostRefused,
  }),
  Rpc.make('AgentCancel', {
    payload: AgentOfChat,
    success: Schema.Void,
    error: HostRefused,
  }),
  Rpc.make('AgentNotes', {
    payload: { computer: Id },
    success: Notes,
    error: HostRefused,
  }),
);

export const noAgents = (why: string) => {
  const refused = () => Effect.fail(new HostRefused({ why }));
  const streamRefused = () => Stream.fail(new HostRefused({ why }));
  return {
    AgentChoices: refused,
    AgentChats: refused,
    AgentStart: streamRefused,
    AgentSend: streamRefused,
    AgentOpen: streamRefused,
    AgentRespond: refused,
    AgentCancel: refused,
    AgentNotes: refused,
  } as const;
};
