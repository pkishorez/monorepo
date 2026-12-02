import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  InstanceSetup,
  InstanceSetupView,
} from './children/actor-instance-setup/index.ts';
import { NewVideo, NewVideoView } from './children/actor-new-video/index.ts';
import {
  init,
  isAdding,
  keysOf,
  ListedSetups,
  ListedVideos,
  newVideoPropsOf,
  setupKeysOf,
  setupPropsOf,
  updates,
  VideoListShape,
  workers,
} from './logic/index.ts';
import { Body, NestedBody } from './view/index.ts';

export const VideoList = VideoListShape.build({
  init,
  on: updates,
  workers,
  data: {
    videos: ListedVideos.follow(keysOf),
    setups: ListedSetups.follow(keysOf),
  },
  children: {
    setup: Actor.child(InstanceSetup, {
      each: setupKeysOf,
      input: (_, key) => ({ key }),
      props: setupPropsOf,
    }),
    newVideo: Actor.child(NewVideo, {
      while: isAdding,
      props: newVideoPropsOf,
      emits: {
        Created: ({ key, id }) => ({ _tag: 'Picked', key, id }),
        Opened: ({ key, id }) => ({ _tag: 'Picked', key, id }),
        Abandoned: () => ({ _tag: 'NewVideoClosed' }),
      },
    }),
  },
});

export const VideoListView = View.make(VideoList, (self) => (
  <Body
    {...self}
    setups={Object.fromEntries(
      self.children.setup.map((each) => [
        each.key,
        <InstanceSetupView key={each.key} instance={each} />,
      ]),
    )}
    newVideo={
      self.children.newVideo ? (
        <NewVideoView instance={self.children.newVideo} />
      ) : null
    }
  />
));

export const VideoListNestedView = View.make(VideoList, (self) => (
  <NestedBody {...self} />
));
