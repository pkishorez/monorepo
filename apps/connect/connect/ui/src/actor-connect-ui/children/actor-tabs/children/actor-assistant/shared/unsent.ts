import { Schema } from 'effect';
import type { InstanceOf } from '@kestack/kabuki/types';
import { chatAsked, ChatFile } from '../../../../../../replica/index.ts';
import type { ChatSeen } from '../../../../../../replica/index.ts';
import {
  chatsNotStarted,
  chatsSeen,
  filesToSendSeen,
  there,
  waitingIn,
} from '../../../shared/index.ts';
import type { AssistantShape } from '../shape.ts';

export const Unsent = Schema.Struct({
  changeId: Schema.String,
  promptId: Schema.String,
  text: Schema.String,
  files: Schema.Array(ChatFile),
  at: Schema.Finite,
  saving: Schema.Literals(['sending', 'queued', 'failed', 'waiting']),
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

const changesIn = (seen: Seen, which: string): ReadonlyArray<Unsent> =>
  sentFromHere(seen)
    .filter(({ args }) => args.chatId === which)
    .map(({ id, status, error, args: { promptId, text, files = [], at } }) => ({
      changeId: id,
      promptId,
      text,
      files,
      at,
      saving:
        status === 'failed'
          ? 'failed'
          : there(seen.props) === null
            ? 'queued'
            : 'sending',
      why: error?.message ?? '',
    }));

const GONE = 'It is no longer on this device. Cancel, and add it again.';

const problemOf = (seen: Seen, files: Unsent['files']) => {
  if (seen.data.files.value._tag !== 'Success') return '';
  const rows = new Map(
    filesToSendSeen(seen).map((file) => [file.fileId, file]),
  );
  for (const { fileId, name } of files) {
    const row = rows.get(fileId);
    const why = row === undefined ? GONE : row.problem?.why;
    if (why !== undefined) return `“${row?.name ?? name}”: ${why}`;
  }
  return '';
};

export const unsentIn = (seen: Seen, which: string): ReadonlyArray<Unsent> => {
  const changes = changesIn(seen, which);
  return [
    ...changes,
    ...waitingIn(seen, which)
      .filter((one) =>
        changes.every(({ promptId }) => promptId !== one.promptId),
      )
      .map(({ promptId, text, files, at }) => ({
        changeId: promptId,
        promptId,
        text,
        files,
        at,
        saving: 'waiting' as const,
        why: problemOf(seen, files),
      })),
  ];
};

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
  const isStarted = new Set(started.map(({ chatId }) => chatId));
  const comes = [
    ...started,
    ...chatsNotStarted(seen).filter(({ chatId }) => !isStarted.has(chatId)),
  ];
  return comes.length === 0
    ? chats
    : [...comes, ...chats].toSorted((one, other) => other.saidAt - one.saidAt);
};

export const chatShown = (seen: Seen, which: string) =>
  chatsShown(seen).find(({ chatId }) => chatId === which) ?? null;
