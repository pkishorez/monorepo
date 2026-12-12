import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Transport } from '@kestack/connect-plugin/ui';
import {
  Notes,
  TrimChoice,
  Version,
  WantChoice,
} from '../../../../../../actions.ts';
import { Offline } from '../../../../../services/offline/contract/index.ts';
import { Shown, Where } from '../../../../logic/shared/index.ts';

export const Tab = Schema.Literals(['summary', 'transcript', 'read']);
export type Tab = typeof Tab.Type;

export const Read = Schema.Struct({
  notes: Schema.NullOr(Notes),
  why: Schema.NullOr(Schema.String),
});
export type Read = typeof Read.Type;

export const Streamed = Schema.Struct({
  url: Schema.String,
  src: Schema.String,
});
export type Streamed = typeof Streamed.Type;

export const OpenedShape = Actor.define('Opened', {
  description:
    'One item of the Library, opened: a video plays, the short version when there is one, beside its summary, transcript and cuts; a bookmark is its own page, or its text where its site does not allow that, with its summary and text in a drawer over it.',
  requires: [Transport, Offline],
  input: Where.fields,
  props: { item: Shown, noted: Schema.Boolean },
  model: {
    ...Where.fields,
    tab: Tab,
    cutting: Schema.Boolean,
    version: Schema.NullOr(Version),
    file: Schema.NullOr(
      Schema.Struct({ key: Schema.String, src: Schema.String }),
    ),
    broken: Schema.Array(Schema.String),
  },
  data: {
    read: { schema: Schema.NullOr(Read), initial: null },
    streamed: { schema: Schema.NullOr(Streamed), initial: null },
  },
  message: {
    TabPicked: Schema.Struct({ tab: Tab }).annotate({
      description:
        'Show one part of the item: a video’s summary or transcript; or a bookmark’s summary or its text to read',
    }),
    NotesLeft: Schema.Struct({}).annotate({
      description: 'Close the summary and text, for the page of this bookmark',
    }),
    CutsOpened: Schema.Struct({}).annotate({
      description: 'Show what was cut to make the short version of this video',
    }),
    CutsClosed: Schema.Struct({}).annotate({
      description: 'Leave what was cut, for the summary and transcript',
    }),
    VersionPicked: Schema.Struct({ version: Version }).annotate({
      description: 'Play the original video, or the short version of it',
    }),
    WantAsked: Schema.Struct({ want: WantChoice }).annotate({
      description:
        'Change what is kept of this item: it ready to watch or read, just its summary, or just its video',
    }),
    ShortenAsked: Schema.Struct({ choice: TrimChoice }).annotate({
      description: 'Cut this video again, more or less than before',
    }),
    ShortenStopped: Schema.Struct({}).annotate({
      description: 'Stop making the short version of this video',
    }),
    RetryPressed: Schema.Struct({}).annotate({
      description:
        'Try again what failed: this video’s download, its short version or its summary, or reading this bookmark’s page',
    }),
    Started: { version: Version },
    Progressed: { watched: Schema.Finite },
    VideoEnded: {},
    CopyOpened: { key: Schema.String, src: Schema.String },
    CopyBroken: { key: Schema.String },
  },
  emits: {
    Ended: {},
    NotesClosed: {},
    Watched: { watched: Schema.Finite },
    WantAsked: { want: WantChoice },
    TrimAsked: { choice: TrimChoice },
    TrimCancelled: {},
    RetryAsked: {},
  },
});
