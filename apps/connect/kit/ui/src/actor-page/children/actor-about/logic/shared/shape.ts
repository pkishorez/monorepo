import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { InstalledPage } from '@kestack/connect-host-contract';
import { Host } from '../../../../../services/host/contract/index.js';
import { Here } from '../../../../../services/here/contract/index.js';
import { Account, Release } from '../../../../../shared/index.js';

const UiUpdate = Schema.Literals([
  'offline',
  'unknown',
  'current',
  'updating',
  'stuck',
  'reloaded',
]);

export const Kept = Schema.Union([
  Schema.TaggedStruct('Measured', {
    total: Schema.Finite,
    computers: Schema.Array(
      Schema.Struct({ id: Schema.String, bytes: Schema.Finite }),
    ),
    others: Schema.Struct({ count: Schema.Finite, bytes: Schema.Finite }),
  }),
  Schema.TaggedStruct('Unmeasured', {}),
]);
export type Kept = typeof Kept.Type;

export const AgentNotes = Schema.Union([
  Schema.TaggedStruct('Read', {
    skill: Schema.NullOr(Schema.String),
    learnings: Schema.String,
  }),
  Schema.TaggedStruct('Unread', { why: Schema.String }),
]);
export type AgentNotes = typeof AgentNotes.Type;

export const Reading = Schema.Literals(['skill', 'learnings']);
export type Reading = typeof Reading.Type;

const asked = (description: string) =>
  Schema.Struct({}).annotate({ description });

export const AboutShape = Actor.define('About', {
  description:
    'The app’s version here, with the release it is and when that was built, what this device keeps of it for each Computer, and clearing that',
  requires: [Here, Account, Host],
  props: {
    title: Schema.String,
    device: Schema.Literals(['phone', 'device']),
    names: Schema.Array(
      Schema.Struct({ id: Schema.String, name: Schema.String }),
    ),
    served: Schema.NullOr(Schema.String),
    release: Schema.NullOr(Release),
    updating: Schema.Array(Schema.String),
    computer: Schema.NullOr(Schema.String),
  },
  model: {
    confirming: Schema.Boolean,
    clearing: Schema.Boolean,
    persisted: Schema.NullOr(Schema.Boolean),
    asking: Schema.Boolean,
    refused: Schema.Boolean,
    now: Schema.NullOr(Schema.Finite),
    exact: Schema.Boolean,
    reading: Schema.NullOr(Reading),
  },
  data: {
    loaded: {
      schema: Schema.Struct({
        version: Schema.NullOr(Schema.String),
        update: Schema.NullOr(UiUpdate),
      }),
    },
    kept: { schema: Kept },
    installed: { schema: Schema.NullOr(InstalledPage) },
    notes: { schema: Schema.NullOr(AgentNotes), initial: null },
  },
  message: {
    ClearAsked: asked('Ask to clear what this device keeps of the app'),
    ClearCancelled: asked('Keep it after all'),
    ClearConfirmed: asked(
      'Clear every account’s copy of the app on this device, then reload; nothing on a Computer changes',
    ),
    KeepAsked: asked('Ask the browser never to clear it by itself'),
    UpdateCheckAsked: asked(
      'Ask Connect whether the app’s door serves a newer page than this phone keeps',
    ),
    UpdateAsked: asked(
      'Download the newer page now and reload the app into it',
    ),
    BuiltSwitched: asked(
      'Switch when the app was built between how long ago and the exact date and time',
    ),
    NotesOpened: Schema.Struct({ reading: Reading }).annotate({
      description:
        'Read what the agent knows of the app, its Skill, or what it learned on this Computer, its Learnings',
    }),
    NotesClosed: asked('Go back from the Skill or the Learnings'),
    Ticked: { now: Schema.Finite },
    PersistedKnown: { persisted: Schema.NullOr(Schema.Boolean) },
    KeepAnswered: { granted: Schema.Boolean },
  },
});
