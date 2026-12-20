import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Memory } from '../services/memory/contract/index.ts';
import { ShowLink } from '../../services/show-link/contract/index.ts';
import { Sources } from '../../services/sources/contract/index.ts';
import { Decks } from '../../services/decks/contract/index.ts';
import { Windows } from '../../services/windows/contract/index.ts';
import {
  DeckEntry,
  Frame,
  Permission,
  Showing,
  Signal,
  SlideMeta,
  SourceInfo,
  StageSize,
  Watched,
} from '../../shared/index.ts';

const StageToggle = Schema.Literals(['onTop', 'follow']);

const Report = Schema.Struct({
  slide: Schema.Number,
  step: Schema.Number,
  showing: Showing,
});

const State = Schema.TaggedUnion({
  Setup: {},
  Playing: { report: Schema.NullOr(Report) },
});

export const ControlShape = Actor.define('Control', {
  description:
    'Sets up a Show before the Stage opens, and runs it while it plays.',
  requires: [Sources, Windows, ShowLink, Memory, Decks],
  input: Schema.Struct({ deck: Schema.NullOr(Schema.String) }),
  model: {
    deck: Schema.NullOr(Schema.String),
    decks: Schema.NullOr(Schema.Array(DeckEntry)),
    title: Schema.String,
    slides: Schema.Array(SlideMeta),
    preview: Schema.Number,
    sources: Schema.NullOr(Schema.Array(SourceInfo)),
    permission: Permission,
    watched: Schema.Array(Watched),
    follow: Schema.Boolean,
    stageSize: StageSize,
    onTop: Schema.Boolean,
    hidden: Schema.Boolean,
    recalled: Schema.Boolean,
    greetings: Schema.Number,
    selected: Schema.NullOr(Schema.String),
    reloads: Schema.Number,
    reloading: Schema.Boolean,
  },
  state: State,
  message: {
    Recalled: {
      watched: Schema.Array(Watched),
      follow: Schema.Boolean,
      stageSize: StageSize,
      onTop: Schema.Boolean,
    },
    Listed: { sources: Schema.Array(SourceInfo), permission: Permission },
    Catalogued: { decks: Schema.Array(DeckEntry) },
    Reloaded: Schema.Struct({}).annotate({
      description:
        'Read the open windows and displays again now, instead of waiting for the next check',
    }),
    Switched: Schema.Struct({
      deck: Schema.NullOr(
        Schema.String.annotate({ examples: ['orbit', 'kinetic'] }),
      ),
    }).annotate({
      description:
        'Play another built Deck in this Show, or no Deck and only windows when null; a playing Stage switches at once',
    }),
    Chosen: { pick: StageToggle },
    Loaded: { title: Schema.String, slides: Schema.Array(SlideMeta) },
    Toggled: Schema.Struct({ source: SourceInfo }).annotate({
      description: 'Watch a window in this Show, or stop watching it',
    }),
    Selected: Schema.Struct({
      id: Schema.NullOr(Schema.String.annotate({ examples: ['window:1'] })),
    }).annotate({
      description:
        'Open the framing view for a watched window, to zoom and pan what the Stage shows of it; null closes it and goes back to the slides',
    }),
    Framed: Schema.Struct({
      id: Schema.String.annotate({ examples: ['window:1'] }),
      frame: Schema.NullOr(Frame),
    }).annotate({
      description:
        'Set how the Stage shows a watched window: mode frame keeps the Stage size (width and height, or null for the slides size) and fits the whole window inside; mode window sizes the Stage to the window, or to its crop in window points, times zoom; null forgets it',
    }),
    Followed: Schema.Struct({ follow: Schema.Boolean }).annotate({
      description:
        'Turn Follow focus on or off: whether focusing a watched window shows it on the Stage',
    }),
    Resized: Schema.Struct({ size: StageSize }).annotate({
      description:
        'Set the size of the Stage, in points, while it shows the slides, and for windows fitted in a frame the same size as the slides',
    }),
    DecksOpened: Schema.Struct({}).annotate({
      description: 'Open the Library, the list of every Deck',
    }),
    Pinned: Schema.Struct({ onTop: Schema.Boolean }).annotate({
      description: 'Keep the Stage above every other window, or not',
    }),
    Hid: Schema.Struct({ hidden: Schema.Boolean }).annotate({
      description:
        'Hide the Stage while the Show plays, or show it again; a call sees no new picture while it is hidden',
    }),
    Previewed: Schema.Struct({ slide: Schema.Number }).annotate({
      description: 'Look at one slide in the setup preview',
    }),
    Started: Schema.Struct({}).annotate({
      description: 'Open the Stage and start the Show',
    }),
    Went: Schema.Struct({ slide: Schema.Number, step: Schema.Number }).annotate(
      {
        description: 'Move the Stage to a slide and step',
      },
    ),
    Stepped: Schema.Struct({ by: Schema.Literals([1, -1]) }).annotate({
      description: 'Move the Stage one step forward or back',
    }),
    Picked: Schema.Struct({ id: Schema.NullOr(Schema.String) }).annotate({
      description:
        'Show one watched window on the Stage now, or the slides when null',
    }),
    Ended: Schema.Struct({}).annotate({
      description: 'End the Show and close the Stage',
    }),
    SettingsOpened: Schema.Struct({}).annotate({
      description: 'Open the Screen Recording pane of System Settings',
    }),
    Heard: { signal: Signal },
    StageChanged: { open: Schema.Boolean },
  },
});
