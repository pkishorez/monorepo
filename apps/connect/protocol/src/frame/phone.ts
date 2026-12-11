import { Schema } from 'effect';

export const PHONE_WAIT = 4_000;

export const PHONE_READ_WAIT = 60_000;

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

export const PhoneAsk = Schema.Union([
  Schema.TaggedStruct('Hello', {}),
  Schema.TaggedStruct('Feel', { touch: Touch }),
  Schema.TaggedStruct('Notify', {
    title: Schema.String.check(Schema.isMaxLength(200)),
    body: Schema.String.check(Schema.isMaxLength(1000)),
  }),
  Schema.TaggedStruct('Download', {
    id: Id,
    url: Schema.String.check(Schema.isMaxLength(8192)),
    title: Schema.String.check(Schema.isMaxLength(200)),
  }),
  Schema.TaggedStruct('Downloads', {}),
  Schema.TaggedStruct('Read', {
    id: Id,
    offset: Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0)),
    length: Schema.Finite.check(
      Schema.isGreaterThan(0),
      Schema.isLessThanOrEqualTo(8 * 1024 * 1024),
    ),
  }),
  Schema.TaggedStruct('Remove', { id: Id }),
  Schema.TaggedStruct('Links', {}),
  Schema.TaggedStruct('LinkTaken', { id: Id }),
]);
export type PhoneAsk = typeof PhoneAsk.Type;

export const PhoneAsked = Schema.Struct({
  _tag: Schema.Literal('PhoneAsked'),
  id: Id,
  ask: PhoneAsk,
});
export type PhoneAsked = typeof PhoneAsked.Type;

export const PhoneOffers = Schema.Struct({
  feel: Schema.Boolean,
  notify: Schema.Boolean,
  download: Schema.Boolean,
  links: Schema.Boolean,
});
export type PhoneOffers = typeof PhoneOffers.Type;

export const PhoneAnswer = Schema.Union([
  Schema.TaggedStruct('Phone', { offers: PhoneOffers }),
  Schema.TaggedStruct('Done', {}),
  Schema.TaggedStruct('Refused', { why: Schema.String }),
  Schema.TaggedStruct('Downloads', {
    downloads: Schema.Array(PhoneDownload),
  }),
  Schema.TaggedStruct('Piece', {
    bytes: Schema.Uint8Array,
    eof: Schema.Boolean,
  }),
  Schema.TaggedStruct('Links', { links: Schema.Array(SharedLink) }),
]);
export type PhoneAnswer = typeof PhoneAnswer.Type;

export const PhoneAnswered = Schema.Struct({
  _tag: Schema.Literal('PhoneAnswered'),
  id: Id,
  answer: PhoneAnswer,
});
export type PhoneAnswered = typeof PhoneAnswered.Type;

export const PhoneNews = Schema.Union([
  Schema.TaggedStruct('DownloadChanged', { download: PhoneDownload }),
  Schema.TaggedStruct('LinkShared', { link: SharedLink }),
]);
export type PhoneNews = typeof PhoneNews.Type;

export const PhoneTold = Schema.Struct({
  _tag: Schema.Literal('PhoneTold'),
  news: PhoneNews,
});
export type PhoneTold = typeof PhoneTold.Type;

export const noPhone: PhoneOffers = {
  feel: false,
  notify: false,
  download: false,
  links: false,
};
