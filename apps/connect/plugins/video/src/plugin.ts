import { Plugin } from '@kestack/connect-plugin';
import {
  listVideos,
  removeVideo,
  retryVideo,
  saveVideo,
  videoInfo,
  watch,
} from './actions.ts';
import { videosTable } from './tables.ts';

export const VideoPlugin = Plugin.define({
  name: 'video',
  title: 'Video',
  about:
    'Video links saved on each Computer and downloaded there with yt-dlp, one at a time, to play from anywhere: save one, list them with how far each download is, look one up with the url its file plays from, retry a failed one, remove one.',
  minCli: '0.0.6',
  tables: [videosTable],
  actions: [saveVideo, listVideos, videoInfo, retryVideo, removeVideo, watch],
});
