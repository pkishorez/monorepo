import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect-plugin/ui';
import { VideoPlugin } from '@kestack/connect-plugin-video/api';
import {
  screenInputOf,
  screenPropsOf,
  VideoPage,
} from '../logic/shared/index.ts';
import { VideoScreen, VideoScreenView } from './actor-video-screen/index.ts';

export const VideoPageLive = VideoPage.build({
  data: { instances: PluginUi.readInstances(VideoPlugin) },
  children: {
    screen: Actor.child(VideoScreen, {
      input: screenInputOf,
      props: screenPropsOf,
    }),
  },
});

export const VideoPageView = View.make(VideoPageLive, ({ children }) => (
  <VideoScreenView instance={children.screen} />
));
