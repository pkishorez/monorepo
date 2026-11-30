import { View } from '@kestack/kabuki/react';
import { ChatsShape, keysOf, ListedChats, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Chats = ChatsShape.build({
  on: updates,
  data: { chats: ListedChats.follow(keysOf) },
});

export const ChatsView = View.make(Chats, (self) => <Body {...self} />);
