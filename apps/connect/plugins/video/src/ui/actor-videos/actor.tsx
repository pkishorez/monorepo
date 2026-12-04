import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect-plugin/ui';
import { Replicas } from '@kestack/std-toolkit/replica';
import { VideoPlugin } from '@kestack/connect-plugin-video/api';
import {
  Library,
  LibraryNestedView,
  LibraryView,
} from './children/actor-library/index.ts';
import {
  init,
  libraryPropsOf,
  updates,
  VideoDevice,
  VideoReplica,
  VideosShape,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';
import { VideoPageLive, VideoPageView } from './video/page.tsx';

export const Videos = VideosShape.build({
  init,
  on: updates,
  workers,
  data: { instances: PluginUi.readInstances(VideoPlugin) },
  provides: {
    capabilities: [VideoReplica, VideoDevice],
    layer: () => Replicas.layer([VideoReplica, VideoDevice]),
  },
  pages: { Video: VideoPageLive },
  children: {
    library: Actor.child(Library, { props: libraryPropsOf }),
  },
});

export const VideosView = View.make(Videos, (self) => (
  <Body
    {...self}
    list={<LibraryView instance={self.children.library} />}
    video={
      self.children.Video ? (
        <VideoPageView instance={self.children.Video} />
      ) : null
    }
  />
));

export const VideosNestedView = View.make(Videos, (self) => (
  <LibraryNestedView instance={self.children.library} />
));
