import { Schema } from 'effect';
import type { InstanceOf } from '@kestack/kabuki/types';
import { chatAsked } from '../../../../../../replica/index.ts';
import type { ChatSeen } from '../../../../../../replica/index.ts';
import { chatsSeen, there } from '../../../shared/index.ts';
import type { AssistantShape } from '../shape.ts';

export const Unsent = Schema.Struct({
  changeId: Schema.String,
  promptId: Schema.String,
  text: Schema.String,
  at: Schema.Finite,
  saving: Schema.Literals(['sending', 'queued', 'failed']),
  why: Schema.String,
});

export type Unsent = typeof Unsent.Type;

type Seen = Pick<InstanceOf<typeof AssistantShape>, 'data' | 'props'>;

const sentFromHere = ({ data, props }: Seen) =>
  (data.sent.value ?? []).flatMap((change) =>
    change.status !== 'unreadable' &&
    change.args.account === props.account.id &&
    change.args.computer === props.computer.computerId
      ? [change]
      : [],
  );

export const unsentIn = (seen: Seen, which: string): ReadonlyArray<Unsent> =>
  sentFromHere(seen)
    .filter(({ args }) => args.chatId === which)
    .map(({ id, status, error, args: { promptId, text, at } }) => ({
      changeId: id,
      promptId,
      text,
      at,
      saving:
        status === 'failed'
          ? 'failed'
          : there(seen.props) === null
            ? 'queued'
            : 'sending',
      why: error?.message ?? '',
    }));

export const chatsShown = (seen: Seen): ReadonlyArray<ChatSeen> => {
  const chats: ReadonlyArray<ChatSeen> = chatsSeen(seen);
  const started = sentFromHere(seen).flatMap((change) => {
    if (
      change._tag !== 'StartChat' ||
      chats.some(({ chatId }) => chatId === change.args.chatId)
    )
      return [];
    const chat = chatAsked(change.args);
    return change.status === 'failed'
      ? [{ ...chat, status: 'Resting' as const, prompts: [] }]
      : [chat];
  });
  return started.length === 0
    ? chats
    : [...started, ...chats].toSorted(
        (one, other) => other.saidAt - one.saidAt,
      );
};

export const chatShown = (seen: Seen, which: string) =>
  chatsShown(seen).find(({ chatId }) => chatId === which) ?? null;
