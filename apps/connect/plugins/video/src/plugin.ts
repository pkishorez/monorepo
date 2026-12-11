import { Plugin } from '@kestack/connect-plugin';
import {
  cancelTrim,
  listVideos,
  removeVideo,
  retryVideo,
  saveVideo,
  trimVideo,
  videoInfo,
  videoSummary,
  videoTranscript,
  watch,
} from './actions.ts';
import { videosTable } from './tables.ts';

export const VideoPlugin = Plugin.define({
  name: 'video',
  title: 'Video',
  about:
    'Video links saved on each Computer and downloaded there with yt-dlp, one at a time, to play from anywhere: save one, list them with how far each download is, look one up with the url its file plays from, retry a failed one, remove one, trim one into a shorter copy without pauses, fillers and ads, and read its transcript and summary.',
  minCli: '0.0.6',
  runs: ['process'],
  takesLinks: true,
  tables: [videosTable],
  actions: [
    saveVideo,
    listVideos,
    videoInfo,
    retryVideo,
    removeVideo,
    trimVideo,
    cancelTrim,
    videoTranscript,
    videoSummary,
    watch,
  ],
});
