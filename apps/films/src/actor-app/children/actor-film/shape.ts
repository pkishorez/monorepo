import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Projector } from '../../../services/projector/contract/index.ts';

const Second = Schema.Number.annotate({ examples: [0, 2.5] });

const Why = Schema.String.annotate({
  examples: ['This browser gives no WebGL'],
});

export const FilmShape = Actor.define('Film', {
  description:
    'One film: played live from its code, or as the video saved from it',
  requires: [Projector],
  input: { film: Schema.String },
  model: { film: Schema.String },
  state: {
    Checking: {},
    Live: { t: Second, playing: Schema.Boolean },
    Saved: { why: Schema.NullOr(Why) },
  },
  message: {
    Checked: { canPlay: Schema.Boolean },
    PlayAsked: Schema.Struct({}).annotate({
      title: 'Play',
      description: 'Plays the film from where it is, or again from its start.',
    }),
    PauseAsked: Schema.Struct({}).annotate({
      title: 'Pause',
      description: 'Stops the film where it is.',
    }),
    Sought: Schema.Struct({ t: Second }).annotate({
      title: 'Go to a second',
      description: 'Shows the film at another second, playing on if it plays.',
    }),
    Moved: { t: Second, playing: Schema.Boolean },
    Told: {},
    Broke: { why: Why },
    VideoAsked: Schema.Struct({}).annotate({
      title: 'Show the video',
      description: 'Shows the video saved from the film.',
    }),
    LiveAsked: Schema.Struct({}).annotate({
      title: 'Show it live',
      description: 'Draws the film from its code, if this browser can.',
    }),
  },
});
