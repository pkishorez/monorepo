import { Schema } from 'effect';
import { eq } from '@tanstack/db';
import { Actor } from '@kestack/kabuki';
import { Navigation } from '@kestack/kabuki/routing';
import { Origins, PluginLinks, PluginStatus } from '@kestack/connect/plugin/ui';
import { Replica } from '@kestack/std-toolkit/replica';
import { CutKind } from '@kestack/connect-plugin-video/api';
import {
  Block,
  DevicePrefs,
  Layout,
  OneVideo,
  Tab,
  VideoDevice,
  VideoReplica,
  watchedId,
} from '../../../../logic/shared/index.ts';

export const VideoRow = Replica.read('VideoRow', {
  uses: [VideoReplica],
  args: OneVideo,
  query:
    ({ key, id }) =>
    (q) =>
      q
        .from({ video: VideoReplica.at(key).videos })
        .where(({ video }) => eq(video.id, id)),
});

export const VideoDetail = Replica.read('VideoDetail', {
  uses: [VideoReplica],
  args: OneVideo,
  query:
    ({ key, id }) =>
    (q) =>
      q
        .from({ detail: VideoReplica.at(key).details })
        .where(({ detail }) => eq(detail.id, id)),
});

export const WatchedPlace = Replica.read('WatchedPlace', {
  uses: [VideoDevice],
  args: OneVideo,
  query:
    ({ key, id }) =>
    (q) =>
      q
        .from({ watched: VideoDevice.at().watched })
        .where(({ watched }) => eq(watched.id, watchedId(key, id))),
});

export const Action = Schema.Literals(['stop', 'resume', 'remove']);
export type Action = typeof Action.Type;

export const Sheet = Schema.Literals(['none', 'delete']);

export const Place = Schema.Struct({
  time: Schema.Finite,
  following: Schema.Boolean,
  transcriptRow: Schema.Finite,
  cutsRow: Schema.Finite,
});
export type Place = typeof Place.Type;

export const RememberArgs = Schema.Struct({
  ...OneVideo.fields,
  ...Place.fields,
  tab: Tab,
});

export const ActArgs = Schema.Struct({ ...OneVideo.fields, action: Action });

const asked = <F extends Schema.Struct.Fields>(
  fields: F,
  description: string,
) => Schema.Struct(fields).annotate({ description });

export const VideoScreenShape = Actor.define('VideoScreen', {
  description:
    'One video on one video Instance, as this device saved it: its steps and live log while it is made, why it stopped or failed, and once done its player, summary, transcript and every cut. Stop, Resume and Delete are refused while it or this device is offline.',
  requires: [PluginLinks, VideoReplica, VideoDevice, Navigation],
  input: OneVideo,
  props: Schema.Struct({
    computerName: Schema.String,
    name: Schema.String,
    block: Schema.NullOr(Block),
    status: Schema.NullOr(PluginStatus),
    origins: Origins,
    online: Schema.Boolean,
    savedAt: Schema.NullOr(Schema.Finite),
  }),
  model: {
    key: Schema.String,
    id: Schema.String,
    tab: Schema.NullOr(Tab),
    filter: Schema.NullOr(CutKind),
    playing: Schema.NullOr(Schema.Int),
    sheet: Sheet,
    busy: Schema.NullOr(Action),
    problem: Schema.NullOr(Schema.String),
  },
  data: {
    video: VideoRow.result,
    detail: VideoDetail.result,
    watched: WatchedPlace.result,
    prefs: DevicePrefs.result,
  },
  message: {
    TabChanged: asked(
      { tab: Tab },
      'Show the summary, the transcript or the cuts of a done video',
    ),
    FilterChanged: asked(
      { filter: Schema.NullOr(CutKind) },
      'Show only the cuts of one kind, or all of them with null',
    ),
    CutOpened: asked(
      { n: Schema.Int },
      'Play the clip of cut n, counted from 0 in the video’s cuts, in a sheet',
    ),
    CutClosed: {},
    CutMoved: { n: Schema.Int },
    LayoutChanged: asked(
      { layout: Layout },
      'Put the player above both columns (theater) or beside them (split), on a wide screen; this device remembers it',
    ),
    PlayerChanged: asked(
      { speed: Schema.Finite, volume: Schema.Finite, muted: Schema.Boolean },
      'Play videos at this speed and volume, muted or not; this device remembers it',
    ),
    PlaceKept: Place,
    Remembered: {},
    StopAsked: asked(
      {},
      'Stop making the video; its finished steps are kept. Refused while it or this device is offline',
    ),
    ResumeAsked: asked(
      {},
      'Go on making a stopped or failed video from its first step not done. Refused while it or this device is offline',
    ),
    DeleteAsked: asked(
      {},
      'Ask before deleting the video; nothing goes until it is confirmed',
    ),
    DeleteConfirmed: asked(
      {},
      'Delete the video, its short video, transcripts, summary and clips from its Computer for good, then go back to the list',
    ),
    SheetClosed: asked({}, 'Close the open question without doing anything'),
    ProblemDismissed: asked({}, 'Hide what went wrong with the last request'),
    Ended: { action: Action, failed: Schema.NullOr(Schema.String) },
    StatusAsked: asked(
      {},
      'Open the Status Page of this video’s Instance, to see why it isn’t running',
    ),
    UpAsked: asked({}, 'Go back to every video'),
  },
});
