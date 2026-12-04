import { Context, type Effect } from 'effect';
import type { MessageState, Part } from '../../../../../contract/index.ts';

export class Chats extends Context.Service<Chats, ChatsService>()(
  'Bot/capability/Chats',
) {}

export interface ChatsService {
  readonly write: (
    reply: ReplyKey,
    parts: ReadonlyArray<Part>,
  ) => Effect.Effect<void>;
  readonly finish: (reply: ReplyKey, ending: Ending) => Effect.Effect<void>;
}

export interface ReplyKey {
  readonly chat: string;
  readonly answer: string;
}

export interface Ending {
  readonly state: Exclude<MessageState, 'streaming'>;
  readonly problem: string | null;
}
