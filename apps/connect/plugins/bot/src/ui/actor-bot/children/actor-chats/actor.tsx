import { Query } from '@kestack/std-toolkit/replica';
import { ChatsProps, everySession, opened } from './logic/index.ts';

export const Chats = Query.make('Chats', {
  props: ChatsProps,
  from: opened,
  query: everySession,
});
