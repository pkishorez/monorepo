import { ChatsShape, ListedChats } from './logic/shared/index.ts';

export const Chats = ChatsShape.build({
  data: {
    chats: ListedChats.follow(({ props }) => ({ computers: props.computers })),
  },
});
