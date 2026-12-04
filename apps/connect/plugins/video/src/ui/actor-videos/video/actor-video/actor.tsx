import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { DevicePrefs } from '../../logic/shared/index.ts';
import { Clip, ClipView } from './children/actor-clip/index.ts';
import { Log, LogView } from './children/actor-log/index.ts';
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
  VideoShape,
  WatchedPlace,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Video = VideoShape.build({
  init,
  on: updates,
  data: {
    video: VideoRow.follow(oneVideoOf),
    detail: VideoDetail.follow(oneVideoOf),
    watched: WatchedPlace.follow(oneVideoOf),
    prefs: DevicePrefs.follow(() => ({})),
  },
  children: {
    log: Actor.child(Log, { while: isUnfinished, input: oneVideoOf }),
    clip: Actor.child(Clip, {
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

export const VideoView = View.make(Video, (self) => (
  <Body
    {...self}
    log={self.children.log ? <LogView instance={self.children.log} /> : null}
    clip={
      self.children.clip ? <ClipView instance={self.children.clip} /> : null
    }
  />
));
