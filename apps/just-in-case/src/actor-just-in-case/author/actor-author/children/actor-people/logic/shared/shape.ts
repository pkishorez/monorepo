import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import {
  Places,
  Spot,
} from '../../../../../../../server/rpc/contract/index.ts';
import { Geolocation } from '../../../../../../../services/geolocation/contract/index.ts';
import { Time } from '../../../../../../../services/time/contract/index.ts';
import { Vault } from '../../../../../../../services/vault/contract/index.ts';

export const Reader = Schema.Struct({
  account: Schema.String,
  name: Schema.String,
  email: Schema.String,
});

export const Permission = Schema.Literals([
  'granted',
  'prompt',
  'denied',
  'unavailable',
]);

export const Refusal = Schema.Literals(['denied', 'unavailable']);
export type Refusal = typeof Refusal.Type;

const Change = Schema.Struct({
  email: Schema.String,
  location: Schema.Boolean,
});

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const PeopleShape = Actor.define('People', {
  description:
    'Where the people who share their location with the author are, live on one map, and whom the author shares their own location with: share it by email and stop any time, turn location on, or pause it. Only the current location is kept, never a history.',
  requires: [Vault, Geolocation, Time],
  input: Reader,
  props: Schema.Struct({ shown: Schema.Boolean }),
  model: {
    reader: Reader,
    typed: Schema.String,
    refused: Schema.NullOr(Schema.String),
    changes: Schema.Array(Change),
    answered: Schema.Array(Schema.String),
    selected: Schema.NullOr(Schema.String),
    flights: Schema.Number,
    me: Schema.NullOr(Spot),
    problem: Schema.NullOr(Schema.String),
  },
  state: {
    Checking: {},
    Off: {},
    On: { finding: Schema.Boolean },
    Paused: {},
    Blocked: { reason: Refusal },
  },
  data: {
    places: { schema: Places },
    now: { schema: Schema.Finite, initial: 0 },
  },
  message: {
    PermissionFound: { permission: Permission, paused: Schema.Boolean },
    EmailTyped: asked(
      { email: Schema.String },
      'Type the email to share your location with, before sharing it',
    ),
    ShareChosen: asked(
      { email: Schema.String },
      'Share your location with this email: they are invited the first time, and once they accept they see where you are while your location is on. Never your own email',
    ),
    StopChosen: asked(
      { email: Schema.String },
      'Stop sharing your location with this email: they stop seeing it at once',
    ),
    ShareEnded: {
      email: Schema.String,
      failed: Schema.NullOr(Schema.String),
    },
    AcceptChosen: asked(
      { from: Schema.String },
      'Accept the invite from this person, by their id: you see what they share, their location and letters, now and later',
    ),
    DeclineChosen: asked(
      { from: Schema.String },
      'Decline the invite from this person, by their id: nothing they share shows here',
    ),
    AnswerEnded: { from: Schema.String, failed: Schema.NullOr(Schema.String) },
    TurnOnChosen: asked(
      {},
      'Turn location on: the browser asks the first time, then where you are is sent every few seconds while the app is open, to the people you share it with alone',
    ),
    PauseChosen: asked(
      {},
      'Pause your location: nothing more is sent until you turn it on again, and the people you share it with see where you were last',
    ),
    Located: { spot: Spot },
    LocationRefused: { reason: Refusal },
    PersonChosen: asked(
      { from: Schema.String },
      'Show one person on the map, by their id, or yourself, by your own',
    ),
  },
});
