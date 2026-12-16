import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { checkAnnotation } from '@kestack/std-toolkit/eschema';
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

export const SAVE_FILE_MAX = 8 * 1024 * 1024;

export const isOutsideLink = (href: string) => {
  const url = URL.parse(href);
  return (
    url !== null &&
    (url.protocol === 'https:' || url.protocol === 'http:') &&
    url.username === '' &&
    url.password === ''
  );
};

export const OutsideLink = Schema.String.check(
  Schema.isMaxLength(8192),
  Schema.makeFilter((href: string) => isOutsideLink(href), {
    expected: 'an http or https address, with no name or password in it',
    ...checkAnnotation({ name: 'outsideLink' }),
  }),
);

const isFileName = (name: string) =>
  name !== '.' &&
  name !== '..' &&
  ![...name].some(
    (char) => char < ' ' || char === '\u007f' || '/\\'.includes(char),
  );

export const FileName = Schema.String.check(
  Schema.isMinLength(1),
  Schema.isMaxLength(200),
  Schema.makeFilter((name: string) => isFileName(name), {
    expected: 'a file name with no folder in it',
    ...checkAnnotation({ name: 'fileName' }),
  }),
);

export const MimeType = Schema.String.check(
  Schema.isMaxLength(200),
  Schema.isPattern(
    /^[a-z0-9][\w!#$&^.+-]*\/[a-z0-9][\w!#$&^.+-]*(; ?[\w.-]+=[\w.-]+)*$/i,
  ),
);

export const FileToSave = Schema.Struct({
  name: FileName,
  type: MimeType,
  bytes: Schema.Uint8Array.check(
    Schema.makeFilter(
      (bytes: Uint8Array) => bytes.byteLength <= SAVE_FILE_MAX,
      {
        expected: `at most ${SAVE_FILE_MAX} bytes`,
      },
    ),
  ),
});
export type FileToSave = typeof FileToSave.Type;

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
  Rpc.make('OpenLink', {
    payload: { url: OutsideLink },
    success: Schema.Void,
    error: HostRefused,
  }),
  Rpc.make('SaveFile', {
    payload: FileToSave,
    success: Schema.Void,
    error: HostRefused,
  }),
);
