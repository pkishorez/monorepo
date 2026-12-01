import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { PluginLinks } from '@kestack/connect/plugin';
import { Strength } from '@kestack/connect-plugin-video/api';
import {
  DevicePrefs,
  OneVideo,
  VideoDevice,
  VideoReplica,
} from '../../../../../../logic/shared/index.ts';

export const Choice = Schema.Struct({
  key: Schema.String,
  computerName: Schema.String,
  name: Schema.String,
  reason: Schema.NullOr(Schema.String),
});
export type Choice = typeof Choice.Type;

export const CreateArgs = Schema.Struct({
  key: Schema.String,
  url: Schema.String,
  strength: Strength,
});

export const Outcome = Schema.TaggedUnion({
  Made: { id: Schema.String },
  Exists: { id: Schema.String },
  Refused: { message: Schema.String },
});
export type Outcome = typeof Outcome.Type;

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const NewVideoShape = Actor.define('NewVideo', {
  description:
    'A new video being added: its YouTube link, how much to cut, and the Instance it runs on when more than one can take it. This device remembers the strength and the Instance.',
  requires: [PluginLinks, VideoReplica, VideoDevice],
  props: Schema.Struct({
    choices: Schema.Array(Choice),
    online: Schema.Boolean,
    pick: Schema.NullOr(Schema.String),
  }),
  model: {
    link: Schema.String,
    strength: Schema.NullOr(Strength),
    chosen: Schema.NullOr(Schema.String),
    creating: Schema.Boolean,
    problem: Schema.NullOr(Schema.String),
    existing: Schema.NullOr(OneVideo),
  },
  data: { prefs: DevicePrefs.result },
  message: {
    LinkChanged: asked(
      { link: Schema.String },
      'Type or paste the YouTube link of the video to shorten, without adding it yet',
    ),
    StrengthPicked: asked(
      { strength: Strength },
      'Cut lightly (silences, fillers, ads), normally (also greetings, small talk, repeats) or heavily (also anecdotes, background)',
    ),
    InstancePicked: asked(
      { key: Schema.String },
      'Run the video on this Instance, by `<computer>/<instance>`; one that can’t take it now is refused',
    ),
    CreateAsked: asked(
      {},
      'Shorten the video at the link on the chosen Instance; refused unless the link names a YouTube video and the Instance can take it',
    ),
    ExistingOpened: asked(
      {},
      'Open the video this link names, which the Instance already has',
    ),
    Dismissed: asked(
      {},
      'Close without adding a video; refused while one is being added',
    ),
    CreateEnded: { args: CreateArgs, outcome: Outcome },
    Remembered: {},
  },
  emits: {
    Created: OneVideo,
    Opened: OneVideo,
    Abandoned: {},
  },
});
