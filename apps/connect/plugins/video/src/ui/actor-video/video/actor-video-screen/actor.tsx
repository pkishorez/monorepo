import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { DevicePrefs } from '../../logic/shared/index.ts';
import { CutClip, CutClipView } from './children/actor-cut-clip/index.ts';
import { VideoLog, VideoLogView } from './children/actor-video-log/index.ts';
import {
  clipInputOf,
  clipKeyOf,
  clipPropsOf,
  init,
  isPlaying,
  isUnfinished,
  oneVideoOf,
  updates,
  VideoDetail,
  VideoRow,
  VideoScreenShape,
  WatchedPlace,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const VideoScreen = VideoScreenShape.build({
  init,
  on: updates,
  data: {
    video: VideoRow.follow(oneVideoOf),
    detail: VideoDetail.follow(oneVideoOf),
    watched: WatchedPlace.follow(oneVideoOf),
    prefs: DevicePrefs.follow(() => ({})),
  },
  children: {
    log: Actor.child(VideoLog, { while: isUnfinished, input: oneVideoOf }),
    clip: Actor.child(CutClip, {
      while: isPlaying,
      key: clipKeyOf,
      input: clipInputOf,
      props: clipPropsOf,
      emits: {
        Closed: () => ({ _tag: 'CutClosed' }),
        Moved: ({ n }) => ({ _tag: 'CutMoved', n }),
      },
    }),
  },
});

export const VideoScreenView = View.make(VideoScreen, (self) => (
  <Body
    {...self}
    log={
      self.children.log ? <VideoLogView instance={self.children.log} /> : null
    }
    clip={
      self.children.clip ? <CutClipView instance={self.children.clip} /> : null
    }
  />
));
