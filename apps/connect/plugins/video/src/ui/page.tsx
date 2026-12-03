import { PluginUi } from '@kestack/connect-plugin/ui';
import { VideoPlugin } from '@kestack/connect-plugin-video/api';
import {
  Video,
  VideoDevice,
  VideoNestedView,
  VideoReplica,
  VideoShape,
  VideoView,
} from './actor-video/index.ts';

export default PluginUi.define(
  VideoPlugin,
  PluginUi.tree(VideoPlugin, {
    page: VideoShape,
    live: Video,
    View: VideoView,
    Nested: VideoNestedView,
    replicas: [VideoReplica, VideoDevice],
  }),
);
