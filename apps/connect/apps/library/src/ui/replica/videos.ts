import { Schema } from 'effect';
import { appServer } from '@kestack/connect-sdk/ui';
import { Replica } from '@kestack/replica-toolkit';
import { stdEntity, stdRow } from '@kestack/replica-toolkit/std-toolkit';
import {
  EVERY_VIDEO,
  LibraryContract,
  Refused,
  Settings,
  Video,
  youtubeId,
} from '../../server/rpc/library/contract/index.ts';

export const libraryServer = appServer(LibraryContract);

export const { group, gate, sync } = libraryServer.rows({
  after: (server, after) => server.VideosAfter({ after }),
  live: (server, after) => server.Videos({ after }),
});

const OneVideo = { computerId: Schema.String, videoId: Schema.String };

export const Videos = Replica.collection('videos', {
  ...stdEntity(Video),
  group,
  gate,
  sync,
});

export const VideoList = Replica.query('VideoList', {
  requires: { videos: Videos },
  args: Schema.Struct({ computerId: Schema.String }),
  query:
    ({ computerId }, { videos }) =>
    (q) =>
      q.from({ video: videos.at({ computerId }) }),
});

export const AddVideo = Replica.mutation('AddVideo', {
  requires: { videos: Videos },
  args: Schema.Struct({
    ...OneVideo,
    link: Schema.String,
    addedAt: Schema.String,
    settings: Settings,
  }),
  error: Refused,
  optimistic: (
    { computerId, videoId, link, addedAt, settings },
    { videos },
  ) => {
    videos.at({ computerId }).insert({
      list: EVERY_VIDEO,
      videoId,
      youtubeId: youtubeId(link) ?? '',
      addedAt,
      settings,
      title: null,
      channel: null,
      seconds: null,
      language: null,
      picture: null,
      original: null,
      transcript: null,
      cutsFound: false,
      short: null,
      summary: false,
      notes: 0,
      status: { _tag: 'Waiting', step: 'Describe' },
      _u: '',
      _d: false,
    });
  },
  run: ({ computerId, ...video }) =>
    libraryServer.ask(computerId, (server) => server.AddVideo(video)),
  commit: (saved, { computerId }, { videos }) => {
    videos.at({ computerId }).upsert([stdRow(saved)]);
  },
});

export const ChangeSettings = Replica.mutation('ChangeSettings', {
  requires: { videos: Videos },
  args: Schema.Struct({ ...OneVideo, settings: Settings }),
  error: Refused,
  optimistic: ({ computerId, videoId, settings }, { videos }) => {
    videos.at({ computerId }).update(videoId, (draft) => {
      draft.settings = settings;
    });
  },
  run: ({ computerId, ...change }) =>
    libraryServer.ask(computerId, (server) => server.ChangeSettings(change)),
  commit: (saved, { computerId }, { videos }) => {
    videos.at({ computerId }).upsert([stdRow(saved)]);
  },
});

export const RetryVideo = Replica.mutation('RetryVideo', {
  requires: { videos: Videos },
  args: Schema.Struct(OneVideo),
  error: Refused,
  optimistic: ({ computerId, videoId }, { videos }) => {
    videos.at({ computerId }).update(videoId, (draft) => {
      if (draft.status._tag === 'Failed')
        draft.status = { _tag: 'Waiting', step: draft.status.step };
    });
  },
  run: ({ computerId, videoId }) =>
    libraryServer.ask(computerId, (server) => server.RetryVideo({ videoId })),
  commit: (saved, { computerId }, { videos }) => {
    videos.at({ computerId }).upsert([stdRow(saved)]);
  },
});

export const DeleteVideo = Replica.mutation('DeleteVideo', {
  requires: { videos: Videos },
  args: Schema.Struct(OneVideo),
  error: Refused,
  optimistic: ({ computerId, videoId }, { videos }) => {
    videos.at({ computerId }).update(videoId, (draft) => {
      draft.status = { _tag: 'Deleting' };
    });
  },
  run: ({ computerId, videoId }) =>
    libraryServer.ask(computerId, (server) => server.DeleteVideo({ videoId })),
  commit: (deleted, { computerId }, { videos }) => {
    videos.at({ computerId }).upsert([stdRow(deleted)]);
  },
});
