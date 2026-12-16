import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/replica-toolkit';
import { Here } from '../../../services/here/contract/index.js';
import { Account, Computers, Picked } from '../../../shared/index.js';
import { Saved } from '../../../shared/index.js';
import { Host } from '../../../services/host/contract/index.js';
import { Reach, Session, Transport } from '../../../shared/index.js';

export const Shows = Schema.Literals(['one', 'all']);
export type Shows = typeof Shows.Type;

export const Tab = Schema.Literals(['computers', 'about']);
export type Tab = typeof Tab.Type;

export const Place = Schema.Struct({
  id: Schema.String,
  name: Schema.String,
  reachable: Schema.Boolean,
  confirmed: Schema.Boolean,
  trouble: Schema.NullOr(
    Schema.Struct({
      tone: Schema.Literals(['ready', 'busy', 'failed', 'idle']),
      text: Schema.String,
    }),
  ),
});
export type Place = typeof Place.Type;

export const One = {
  computer: Place,
  computers: Schema.Array(Place),
} as const;

export const All = { computers: Schema.Array(Place) } as const;

export const Refusal = Schema.Struct({
  computer: Schema.String,
  why: Schema.String,
});
export type Refusal = typeof Refusal.Type;

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const PageShape = Actor.define('Page', {
  description:
    'One app’s page: its name with the Computer it shows, or what is wrong there, under it; a drawer with every Computer and what this device keeps; and the app itself, or one message while there is nothing to show',
  requires: [
    ...Replica.requires(Computers, Picked),
    Account,
    Transport,
    Saved,
    Here,
    Host,
  ],
  model: {
    title: Schema.String,
    shows: Shows,
    device: Schema.Literals(['phone', 'device']),
    picked: Schema.NullOr(Schema.String),
    session: Schema.NullOr(Session),
    reach: Reach,
    waited: Schema.Boolean,
    watched: Schema.Array(Schema.String),
    drawer: Schema.Struct({ open: Schema.Boolean, tab: Tab }),
    reloading: Schema.Boolean,
    refused: Schema.Array(Refusal),
    chatAsked: Schema.Finite,
  },
  state: { Opening: {}, Shown: {}, Blank: {} },
  data: {
    computers: Computers.data,
    picked: Picked.data,
    saved: { schema: Schema.Array(Schema.String), initial: [] },
  },
  message: {
    DrawerOpened: asked(
      { tab: Tab },
      'Open the drawer at every Computer and how each is doing, or at what this device keeps and the app’s version',
    ),
    DrawerClosed: asked({}, 'Close the drawer'),
    Picked: asked(
      { computer: Schema.String },
      'Show one Computer, by its id, in an app that shows one at a time; this device remembers it for next time',
    ),
    ReloadAsked: asked(
      { computer: Schema.NullOr(Schema.String) },
      'Reload the app on one Computer, by its id, or with null on every one where it isn’t working',
    ),
    ConnectAsked: asked({}, 'Leave for Connect, to turn the app on there'),
    ChatAsked: asked(
      {},
      'Open the chat with this app’s agent, as the chat button in the header does',
    ),
    DeviceKnown: { device: Schema.Literals(['phone', 'device']) },
    Heard: { session: Session },
    ReachChanged: { reach: Reach },
    Waited: {},
    Settled: { computer: Schema.String },
    Watched: { computers: Schema.Array(Schema.String) },
    Turned: { to: Schema.Literals(['Shown', 'Blank']) },
    ReloadEnded: { refused: Schema.Array(Refusal) },
  },
});
