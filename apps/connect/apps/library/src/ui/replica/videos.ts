import { appReplica } from '@kestack/connect-sdk/ui';
import {
  EVERY_VIDEO,
  LibraryContract,
  youtubeId,
} from '../../server/rpc/library/contract/index.ts';

export const app = appReplica(LibraryContract);

export const Videos = app.collection('Videos');

export const VideoList = Videos.all;

export const AddVideo = app.mutation('AddVideo', {
  changes: Videos,
  optimistic: ({ videoId, link, addedAt, settings }, videos) =>
    videos.insert({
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
    }),
});

export const ChangeSettings = app.mutation('ChangeSettings', {
  changes: Videos,
  optimistic: ({ videoId, settings }, videos) =>
    videos.update(videoId, (video) => {
      video.settings = settings;
    }),
});

export const RetryVideo = app.mutation('RetryVideo', {
  changes: Videos,
  optimistic: ({ videoId }, videos) =>
    videos.update(videoId, (video) => {
      if (video.status._tag === 'Failed')
        video.status = { _tag: 'Waiting', step: video.status.step };
    }),
});

export const CheckTools = app.mutation('CheckTools');
