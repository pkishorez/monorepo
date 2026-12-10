import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Replica } from '@kestack/std-toolkit/replica';
import { Phone, Plugin, Transport } from '@kestack/connect-plugin/ui';
import {
  LINK_MAX,
  Summary,
  Transcript,
  TrimChoice,
  Version,
  watch,
} from '../../../../actions.ts';
import { VideoPlugin } from '../../../../plugin.ts';
import { Address } from '../../../services/address/contract/index.ts';
import { Offline } from '../../../services/offline/contract/index.ts';

export const VideoReplica = Plugin.replica(VideoPlugin, {
  videos: { from: watch },
});

export const VideosOn = Replica.read('VideosOn', {
  uses: [VideoReplica],
  args: Schema.Struct({ computer: Schema.String }),
  query:
    ({ computer }) =>
    (q) =>
      q
        .from({ video: VideoReplica.at(computer).videos })
        .orderBy(({ video }) => video.savedAt, 'desc'),
});

export const Copy = Schema.Struct({
  key: Schema.String,
  title: Schema.String,
  state: Schema.Literals(['keeping', 'kept']),
  progress: Schema.Finite,
  size: Schema.NullOr(Schema.Finite),
});

export const keyOf = (computer: string, id: string) => `${computer}:${id}`;

export const trimmedKeysOf = (computer: string, id: string) =>
  `${keyOf(computer, id)}:trimmed`;

export const trimmedKeyOf = (computer: string, id: string, askedAt: number) =>
  `${trimmedKeysOf(computer, id)}:${askedAt}`;

export const Pane = Schema.Literals(['transcript', 'summary']);

export type Pane = typeof Pane.Type;

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

const Link = Schema.String.check(Schema.isMaxLength(LINK_MAX));

export const VideoShape = Actor.define('Video', {
  description:
    'Every Computer that runs Video in a sidebar, and the videos saved on the one picked, newest first, each downloading there one at a time: play a ready one from its Computer, or keep it on this device to play while away. A video can be trimmed on its Computer into a shorter copy, and watched full screen with its transcript, summary and chapters. A link the page is opened with, ?add=<link>, is offered to save; one shared from another app on the phone is saved to the Computer shown.',
  requires: [VideoReplica, Plugin.Connect, Transport, Offline, Address, Phone],
  model: {
    draft: Schema.String,
    picked: Schema.NullOr(Schema.String),
    problem: Schema.NullOr(Schema.String),
    addDraft: Schema.NullOr(Schema.String),
    addClosed: Schema.Boolean,
    playing: Schema.NullOr(Schema.String),
    src: Schema.NullOr(Schema.String),
    version: Version,
    choice: TrimChoice,
    watching: Schema.Boolean,
    pane: Pane,
    stamp: Schema.String,
    shared: Schema.Array(
      Schema.Struct({ id: Schema.String, url: Schema.String }),
    ),
  },
  data: {
    computers: Plugin.Computers.result,
    picked: Plugin.Picked.result,
    videos: VideosOn.result,
    asked: { schema: Schema.NullOr(Schema.String), initial: null },
    copies: { schema: Schema.Array(Copy), initial: [] },
    transcript: { schema: Schema.NullOr(Transcript), initial: null },
    summary: { schema: Schema.NullOr(Summary), initial: null },
  },
  message: {
    Drafted: asked({ url: Link }, 'Type or paste the video link to save next'),
    SaveAsked: asked(
      {},
      'Save the typed link to the Computer shown, at once, which downloads it; it goes again if that Computer refuses it, and a link already saved there is not saved twice; refused while it is away',
    ),
    Picked: asked(
      { place: Schema.String },
      'Show one Computer, by its id, and save the next video to it; this device remembers it for next time',
    ),
    AddDrafted: asked(
      { url: Link },
      'Edit the link the page was opened with, before saving it',
    ),
    AddConfirmed: asked(
      {},
      'Save the link the page was opened with to the Computer shown, and drop it from the address',
    ),
    AddDismissed: asked(
      {},
      'Do not save the link the page was opened with, and drop it from the address',
    ),
    Played: asked(
      { id: Schema.String },
      'Play one ready video of the Computer shown, by its id: from this device when it is kept here, else from its Computer',
    ),
    PlayerClosed: asked({}, 'Stop playing and close the player'),
    KeepAsked: asked(
      { id: Schema.String },
      'Keep one ready video, by its id, on this device, so it plays while its Computer is away or this device is offline',
    ),
    CopyRemoved: asked(
      { id: Schema.String },
      'Remove the copy of one video, by its id, kept on this device; the video stays on its Computer',
    ),
    RetryAsked: asked(
      { id: Schema.String },
      'Download one failed video, by its id, again; refused while its Computer is away',
    ),
    Removed: asked(
      { id: Schema.String },
      'Remove one video, by its id, from its Computer for good, with its file and the copy kept on this device; refused while that Computer is away',
    ),
    TrimAsked: asked(
      { id: Schema.String, choice: TrimChoice },
      'Trim one video, by its id, on its Computer into a shorter copy, keeping the original; one still downloading is trimmed once it is downloaded, and trimming again replaces the trimmed copy; refused while its Computer is away',
    ),
    TrimCancelled: asked(
      { id: Schema.String },
      'Stop trimming one video, by its id; a trimmed copy made before stays',
    ),
    ChoicePicked: asked(
      { choice: TrimChoice },
      'Pick how much the next trim takes out',
    ),
    VersionPicked: asked(
      { version: Version },
      'Play the original or the trimmed video of the one playing',
    ),
    WatchOpened: asked(
      {},
      'Open the video playing full screen, with its transcript, summary and chapters',
    ),
    WatchClosed: asked({}, 'Leave full screen, back to the player'),
    PanePicked: asked(
      { pane: Pane },
      'Show the transcript or the summary and chapters beside the video',
    ),
    KeepTrimmedAsked: asked(
      { id: Schema.String },
      'Keep the trimmed copy of one video, by its id, on this device, so it plays while its Computer is away',
    ),
    TrimmedCopyRemoved: asked(
      { id: Schema.String },
      'Remove the trimmed copy of one video, by its id, kept on this device',
    ),
    Refreshed: { stamp: Schema.String },
    Settled: { place: Schema.String },
    LinkShared: { id: Schema.String, url: Schema.String },
    SharedPicked: { id: Schema.String },
    CopyOutdated: { key: Schema.String },
    Opened: {
      src: Schema.NullOr(Schema.String),
      failed: Schema.NullOr(Schema.String),
    },
    Ended: { failed: Schema.NullOr(Schema.String) },
  },
});
