import { Layer } from 'effect';
import { Plugin } from '@kestack/connect-plugin/ui';
import { VideoPlugin } from '../plugin.ts';
import { VideoReplica, VideoView } from './actor-video/index.ts';
import { layer as address } from './services/address/real/index.ts';
import { layer as offline } from './services/offline/real/index.ts';

export default Plugin.ui(VideoPlugin, VideoView, {
  shows: 'one',
  replicas: [VideoReplica],
  layer: Layer.merge(offline, address),
});
