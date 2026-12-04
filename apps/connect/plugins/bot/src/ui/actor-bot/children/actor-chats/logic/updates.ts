import { Router } from '@kestack/kabuki/routing';
import type { UpdatesOf } from '@kestack/kabuki/types';
import { chatRouteOf } from '../../../logic/shared/index.ts';
import type { ChatsShape } from './shared/index.ts';

export const updates: UpdatesOf<typeof ChatsShape> = {
  FirstFound: (at) => ({ command: Router.replace(chatRouteOf(at)) }),
};
