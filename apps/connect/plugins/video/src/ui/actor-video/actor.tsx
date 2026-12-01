import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { VideoPlugin } from '@kestack/connect-plugin-video/api';
import { VideoList, VideoListView } from './children/actor-video-list/index.ts';
import {
  init,
  isListed,
  listPropsOf,
  updates,
  VideoShape,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';
import { VideoPageLive, VideoPageView } from './video/page.tsx';

export const Video = VideoShape.build({
  init,
  on: updates,
  workers,
  data: { instances: PluginUi.readInstances(VideoPlugin) },
  pages: { Video: VideoPageLive },
  children: {
    list: Actor.child(VideoList, { while: isListed, props: listPropsOf }),
  },
});

export const VideoView = View.make(Video, (self) => (
  <Body
    {...self}
    list={
      self.children.list ? (
        <VideoListView instance={self.children.list} />
      ) : null
    }
    video={
      self.children.Video ? (
        <VideoPageView instance={self.children.Video} />
      ) : null
    }
  />
));
