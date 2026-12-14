import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Computer, People, Plugin } from '../../../../logic/shared/index.ts';

export const Place = Schema.Literals([
  'account',
  'computers',
  'apps',
  'device',
]);
export type Place = typeof Place.Type;

export const SettingsShape = Actor.define('Settings', {
  description:
    'Settings of one Account, as a list of places: the Account itself, its Computers in the User’s order each with its agents, models and keys, its apps with what each may use, and what Connect keeps on this device',
  input: Schema.Struct({ account: Schema.String }),
  props: {
    ...People,
    computers: Schema.Array(Computer),
    plugins: Schema.Array(Plugin),
    asked: Schema.Finite,
  },
  model: {
    account: Schema.String,
    place: Schema.NullOr(Place),
  },
  message: {
    PlaceChosen: Schema.Struct({ place: Place }).annotate({
      description:
        'Open one place of Settings: account, computers, apps or device; on a phone it slides over the list of places',
    }),
    PlaceLeft: Schema.Struct({}).annotate({
      description:
        'Go back from a place to the list of places, as Back or a swipe right does on a phone',
    }),
    AccountChosen: Schema.Struct({ id: Schema.String }).annotate({
      description:
        'Make another Account signed in on this browser the active one, by its id from props.others',
    }),
    GoogleChosen: Schema.Struct({}).annotate({
      description: 'Add another Account, leaving for Google’s own page',
    }),
    SignOutChosen: Schema.Struct({}).annotate({
      description: 'Sign this Account out of this browser',
    }),
    SignOutAllChosen: Schema.Struct({}).annotate({
      description: 'Sign every Account out of this browser',
    }),
  },
  emits: {
    AccountChosen: { id: Schema.String },
    GoogleChosen: {},
    SignOutChosen: {},
    SignOutAllChosen: {},
  },
});
