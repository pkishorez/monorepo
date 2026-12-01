import { FilmIcon } from 'lucide-react';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { VideoPlugin } from '@kestack/connect-plugin-video/api';
import {
  Video,
  VideoDevice,
  VideoReplica,
  VideoShape,
  VideoView,
} from './actor-video/index.ts';
import { VideoEmpty } from './empty.tsx';

export default PluginUi.make(VideoPlugin, {
  title: 'Video',
  icon: FilmIcon,
  page: VideoShape,
  live: Video,
  replicas: [VideoReplica, VideoDevice],
  empty: VideoEmpty,
  View: VideoView,
});
