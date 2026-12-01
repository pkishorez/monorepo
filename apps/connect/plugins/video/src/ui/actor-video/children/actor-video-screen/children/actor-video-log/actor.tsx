import { View } from '@kestack/kabuki/react';
import { init, LogLines, updates, VideoLogShape } from './logic/index.ts';
import { Body } from './view/index.ts';

export const VideoLog = VideoLogShape.build({
  init,
  on: updates,
  data: {
    lines: LogLines.follow(({ model }) => ({ key: model.key, id: model.id })),
  },
});

export const VideoLogView = View.make(VideoLog, (self) => <Body {...self} />);
