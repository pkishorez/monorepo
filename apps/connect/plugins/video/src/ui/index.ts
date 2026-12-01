import { FilmIcon } from 'lucide-react';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { VideoPlugin } from '@kestack/connect-plugin-video/api';
import {
  Video,
  VideoDevice,
  VideoNestedView,
  VideoReplica,
  VideoShape,
  VideoView,
} from './actor-video/index.ts';

export default PluginUi.make(VideoPlugin, {
  title: 'Video',
  icon: FilmIcon,
  page: VideoShape,
  live: Video,
  replicas: [VideoReplica, VideoDevice],
  View: VideoView,
  Nested: VideoNestedView,
});
