import { View } from '@kestack/kabuki/react';
import {
  init,
  OpenedShape,
  readArgsOf,
  linkStream,
  readNotes,
  streamArgsOf,
  updates,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Opened = OpenedShape.build({
  init,
  on: updates,
  workers,
  data: {
    read: { args: readArgsOf, read: readNotes },
    streamed: { args: streamArgsOf, read: linkStream },
  },
});

export const OpenedView = View.make(Opened, (self) => <Body {...self} />);
