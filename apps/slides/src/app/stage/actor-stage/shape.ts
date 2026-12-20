import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { ShowLink } from '../../services/show-link/contract/index.ts';
import { Sources } from '../../services/sources/contract/index.ts';
import { Windows } from '../../services/windows/contract/index.ts';
import {
  Focus,
  Signal,
  SlideMeta,
  StageSize,
  Watched,
} from '../../shared/index.ts';

const Measured = Schema.Struct({
  id: Schema.String.annotate({ examples: ['window:1:0'] }),
  width: Schema.Number,
  height: Schema.Number,
});

const State = Schema.TaggedUnion({
  Slides: {},
  Live: { id: Schema.String },
  Waiting: {},
});

export type State = typeof State.Type;

export const StageShape = Actor.define('Stage', {
  description:
    'The one window shared in a call: the Deck, or the Live Source the presenter is working in. It only shows; the Control drives it.',
  requires: [ShowLink, Sources, Windows],
  input: Schema.Struct({ deck: Schema.NullOr(Schema.String) }),
  model: {
    deck: Schema.NullOr(Schema.String),
    slides: Schema.Array(SlideMeta),
    slide: Schema.Number,
    step: Schema.Number,
    watched: Schema.Array(Watched),
    follow: Schema.Boolean,
    stageSize: StageSize,
    ratio: Schema.Number,
    sizes: Schema.Array(Measured),
  },
  state: State,
  message: {
    Loaded: { slides: Schema.Array(SlideMeta) },
    Heard: { signal: Signal },
    Focused: { focus: Focus },
    Sized: Measured,
    Lost: { id: Schema.String.annotate({ examples: ['window:1:0'] }) },
    Moved: Schema.Struct({ x: Schema.Number, y: Schema.Number }).annotate({
      description:
        'Move the Stage so its top-left corner sits at this point on the screen',
    }),
    Keyed: Schema.Struct({
      key: Schema.String.annotate({
        examples: ['ArrowRight', 'ArrowLeft', 'a'],
      }),
    }).annotate({
      description:
        'A key pressed on the Stage while it shows the slides; arrows and space step the Show',
    }),
  },
});
