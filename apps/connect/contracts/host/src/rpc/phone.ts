import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { HostRefused, Id } from './refused.js';

export const Touch = Schema.Literals([
  'tick',
  'tap',
  'snap',
  'success',
  'warning',
  'failure',
]);
export type Touch = typeof Touch.Type;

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

export const DownloadPiece = Schema.Struct({
  bytes: Schema.Uint8Array,
  eof: Schema.Boolean,
});
export type DownloadPiece = typeof DownloadPiece.Type;

export const PhoneState = Schema.Struct({
  offers: PhoneOffers,
  downloads: Schema.Array(PhoneDownload),
  links: Schema.Array(SharedLink),
});
export type PhoneState = typeof PhoneState.Type;

export const noPhoneState: PhoneState = {
  offers: noPhone,
  downloads: [],
  links: [],
};

export const PhoneRpc = RpcGroup.make(
  Rpc.make('Phone', {
    success: PhoneState,
    stream: true,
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
);
