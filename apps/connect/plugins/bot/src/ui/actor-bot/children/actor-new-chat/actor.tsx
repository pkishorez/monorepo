import { View } from '@kestack/kabuki/react';
import { init, NewChatShape, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const NewChat = NewChatShape.build({
  init,
  on: updates,
  workers,
});

export const NewChatView = View.make(NewChat, (self) => <Body {...self} />);
