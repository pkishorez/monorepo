import { Schema } from 'effect';
import { EntityESchema } from '@kestack/std-toolkit/eschema';

export const Letter = EntityESchema.make('Letter', 'id', {
  account: Schema.String,
  to: Schema.String,
  body: Schema.String,
  link: Schema.String,
  writtenAt: Schema.Finite,
  opensAt: Schema.Finite,
  public: Schema.Boolean,
  recipients: Schema.Array(Schema.String),
}).build();
export type Letter = typeof Letter.Type;

export const Me = Schema.Struct({ handle: Schema.String });
export type Me = typeof Me.Type;

export const Envelope = Schema.TaggedUnion({
  Sealed: {
    from: Schema.String,
    to: Schema.String,
    opensAt: Schema.Finite,
  },
  Opened: {
    from: Schema.String,
    to: Schema.String,
    body: Schema.String,
    writtenAt: Schema.Finite,
  },
});
export type Envelope = typeof Envelope.Type;

export const PublicLetter = Schema.TaggedUnion({
  Sealed: {
    id: Schema.String,
    to: Schema.String,
    opensAt: Schema.Finite,
  },
  Opened: {
    id: Schema.String,
    to: Schema.String,
    body: Schema.String,
    opensAt: Schema.Finite,
  },
});
export type PublicLetter = typeof PublicLetter.Type;

export const Profile = Schema.Struct({
  handle: Schema.String,
  name: Schema.String,
  letters: Schema.Array(PublicLetter),
});
export type Profile = typeof Profile.Type;

export const Invite = Schema.Struct({
  from: Schema.String,
  name: Schema.String,
  invitedAt: Schema.Finite,
  letters: Schema.Boolean,
  location: Schema.Boolean,
});
export type Invite = typeof Invite.Type;

export const Sender = Schema.Struct({
  from: Schema.String,
  name: Schema.String,
  letters: Schema.Array(PublicLetter),
});
export type Sender = typeof Sender.Type;

export const Inbox = Schema.Struct({
  invites: Schema.Array(Invite),
  senders: Schema.Array(Sender),
});
export type Inbox = typeof Inbox.Type;

export const Spot = Schema.Struct({
  lat: Schema.Finite.check(Schema.isBetween({ minimum: -90, maximum: 90 })),
  lng: Schema.Finite.check(Schema.isBetween({ minimum: -180, maximum: 180 })),
  accuracy: Schema.Finite.check(Schema.isGreaterThanOrEqualTo(0)),
  at: Schema.Finite,
});
export type Spot = typeof Spot.Type;

export const Place = Schema.Struct({
  from: Schema.String,
  name: Schema.String,
  spot: Schema.NullOr(Spot),
});
export type Place = typeof Place.Type;

export const Sharing = Schema.Struct({
  email: Schema.String,
  status: Schema.Literals(['pending', 'accepted', 'declined']),
});
export type Sharing = typeof Sharing.Type;

export const Places = Schema.Struct({
  invites: Schema.Array(Invite),
  people: Schema.Array(Place),
  sharing: Schema.Array(Sharing),
});
export type Places = typeof Places.Type;

export class LinkNotFound extends Schema.TaggedError<LinkNotFound>()(
  'LinkNotFound',
  { link: Schema.String },
) {}

export class HandleNotFound extends Schema.TaggedError<HandleNotFound>()(
  'HandleNotFound',
  { handle: Schema.String },
) {}
