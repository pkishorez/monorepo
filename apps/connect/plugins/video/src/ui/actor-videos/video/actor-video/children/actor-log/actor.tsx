import { View } from '@kestack/kabuki/react';
import { init, LogLines, updates, LogShape } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Log = LogShape.build({
  init,
  on: updates,
  data: {
    lines: LogLines.follow(({ model }) => ({ key: model.key, id: model.id })),
  },
});

export const LogView = View.make(Log, (self) => <Body {...self} />);
