import { Actor } from '@kestack/kabuki';
import { useChildren, View } from '@kestack/kabuki/react';
import { useRouter } from '@kestack/kabuki/routing';
import { openOf } from '../../logic/shared/index.ts';
import {
  InstanceSetup,
  InstanceSetupView,
  sheetOf,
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
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const VideoList = VideoListShape.build({
  init,
  on: updates,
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
        Created: ({ key, id }) => ({ _tag: 'Picked', key, id, replace: false }),
        Opened: ({ key, id }) => ({ _tag: 'Picked', key, id, replace: false }),
        Abandoned: () => ({ _tag: 'NewVideoClosed' }),
      },
    }),
  },
});

export const VideoListView = View.make(VideoList, (self) => {
  const sheets = useChildren(self.children.setup, sheetOf);
  const current = openOf(useRouter().route);
  return (
    <Body
      {...self}
      current={current}
      replace={current !== null}
      sheet={sheets.some(Boolean)}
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
  );
});
