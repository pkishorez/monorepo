import { PluginUi } from '@kestack/connect-plugin/ui';
import { VideoPlugin } from '@kestack/connect-plugin-video/api';
import {
  Videos,
  VideosNestedView,
  VideosShape,
  VideosView,
} from './actor-videos/index.ts';

export default PluginUi.define(
  VideoPlugin,
  PluginUi.tree(VideoPlugin, {
    page: VideosShape,
    live: Videos,
    View: VideosView,
    Nested: VideosNestedView,
  }),
);
