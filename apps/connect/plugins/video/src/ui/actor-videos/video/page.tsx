import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect-plugin/ui';
import { VideoPlugin } from '@kestack/connect-plugin-video/api';
import {
  videoInputOf,
  videoPropsOf,
  VideoPage,
} from '../logic/shared/index.ts';
import { Video, VideoView } from './actor-video/index.ts';

export const VideoPageLive = VideoPage.build({
  data: { instances: PluginUi.readInstances(VideoPlugin) },
  children: {
    video: Actor.child(Video, {
      input: videoInputOf,
      props: videoPropsOf,
    }),
  },
});

export const VideoPageView = View.make(VideoPageLive, ({ children }) => (
  <VideoView instance={children.video} />
));
