import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Replicas } from '@kestack/std-toolkit/replica';
import { VideoList, VideoListView } from './children/actor-video-list/index.ts';
import {
  VideoScreen,
  VideoScreenView,
} from './children/actor-video-screen/index.ts';
import {
  init,
  listPropsOf,
  screenPropsOf,
  updates,
  VideoDevice,
  VideoReplica,
  VideoShape,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Video = VideoShape.build({
  init,
  on: updates,
  workers,
  provides: {
    capabilities: [VideoReplica, VideoDevice],
    layer: () => Replicas.layer([VideoReplica, VideoDevice]),
  },
  children: {
    list: Actor.child(VideoList, {
      props: listPropsOf,
      emits: {
        Opened: ({ key, id }) => ({ _tag: 'VideoOpened', key, id }),
        StatusOpened: ({ computer, instance }) => ({
          _tag: 'StatusAsked',
          computer,
          instance,
        }),
        Upped: () => ({ _tag: 'UpAsked' }),
      },
    }),
  },
  states: {
    Watching: {
      children: {
        screen: Actor.child(VideoScreen, {
          key: ({ state }) => `${state.key}/${state.id}`,
          input: ({ state }) => ({ key: state.key, id: state.id }),
          props: screenPropsOf,
          emits: {
            Closed: () => ({ _tag: 'ScreenClosed' }),
            StatusOpened: ({ computer, instance }) => ({
              _tag: 'StatusAsked',
              computer,
              instance,
            }),
          },
        }),
      },
    },
  },
});

export const VideoView = View.make(Video, (self) => (
  <Body
    {...self}
    list={<VideoListView instance={self.children.list} />}
    screen={
      self._tag === 'Watching' ? (
        <VideoScreenView
          key={self.children.screen.address}
          instance={self.children.screen}
        />
      ) : null
    }
  />
));
