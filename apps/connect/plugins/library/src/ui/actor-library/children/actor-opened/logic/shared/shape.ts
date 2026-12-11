import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Transport } from '@kestack/connect-plugin/ui';
import {
  Cuts,
  Summary,
  Transcript,
  TrimChoice,
  Version,
} from '../../../../../../actions.ts';
import { Offline } from '../../../../../services/offline/contract/index.ts';
import { Shown, Where } from '../../../../logic/shared/index.ts';

export const Tab = Schema.Literals(['summary', 'transcript', 'cuts']);
export type Tab = typeof Tab.Type;

export const OpenedShape = Actor.define('Opened', {
  description:
    'One item of the Library, opened: a video plays, the short version when there is one, beside its summary, transcript and cuts; a bookmark shows its summary.',
  requires: [Transport, Offline],
  input: Where.fields,
  props: { item: Shown },
  model: {
    ...Where.fields,
    tab: Tab,
    version: Schema.NullOr(Version),
    file: Schema.NullOr(
      Schema.Struct({ key: Schema.String, src: Schema.String }),
    ),
    broken: Schema.Array(Schema.String),
  },
  data: {
    summary: { schema: Schema.NullOr(Summary), initial: null },
    transcript: { schema: Schema.NullOr(Transcript), initial: null },
    cuts: { schema: Schema.NullOr(Cuts), initial: null },
  },
  message: {
    TabPicked: Schema.Struct({ tab: Tab }).annotate({
      description: 'Show the video’s summary, its transcript or what was cut',
    }),
    VersionPicked: Schema.Struct({ version: Version }).annotate({
      description: 'Play the original video, or the short version of it',
    }),
    ShortenAsked: Schema.Struct({ choice: TrimChoice }).annotate({
      description: 'Make the short version of this video, with its summary',
    }),
    ShortenStopped: Schema.Struct({}).annotate({
      description: 'Stop making the short version of this video',
    }),
    RetryPressed: Schema.Struct({}).annotate({
      description: 'Download this video, or sum up this bookmark’s page, again',
    }),
    Started: { version: Version },
    Progressed: { watched: Schema.Finite },
    VideoEnded: {},
    CopyOpened: { key: Schema.String, src: Schema.String },
    CopyBroken: { key: Schema.String },
  },
  emits: {
    Ended: {},
    Watched: { watched: Schema.Finite },
    TrimAsked: { choice: TrimChoice },
    TrimCancelled: {},
    RetryAsked: {},
  },
});
