import type { ReplicaResult } from '@kestack/replica-toolkit';
import { chatAsked } from '../../../../replica/index.ts';
import type {
  ChatSeen,
  FileToSend,
  MessageToSend,
} from '../../../../replica/index.ts';
import { chatSeen, chatsSeen } from './chats.ts';

type Read<A> = ReplicaResult<ReadonlyArray<A>, { readonly message: string }>;

interface Files {
  readonly data: { readonly files: { readonly value: Read<FileToSend> } };
}

interface Progress {
  readonly data: {
    readonly progress: {
      readonly value: Read<{
        readonly fileId: string;
        readonly arrived: number;
      }>;
    };
  };
}

export type Arrived = ReadonlyMap<string, number>;

interface Messages {
  readonly data: { readonly messages: { readonly value: Read<MessageToSend> } };
}

interface Chats {
  readonly data: { readonly chats: { readonly value: Read<ChatSeen> } };
}

const NONE: ReadonlyArray<never> = [];

const rowsIn = <A>(read: Read<A>): ReadonlyArray<A> =>
  read._tag === 'Pending' ? NONE : (read.value ?? NONE);

export const filesToSendSeen = ({ data }: Files) => rowsIn(data.files.value);

export const arrivedSeen = ({ data }: Progress): Arrived =>
  new Map(
    rowsIn(data.progress.value).map(({ fileId, arrived }) => [fileId, arrived]),
  );

export const messagesToSendSeen = ({ data }: Messages) =>
  rowsIn(data.messages.value);

export const waitingIn = (seen: Messages, which: string) =>
  messagesToSendSeen(seen).filter(
    ({ chatId, isTakenBack }) => chatId === which && !isTakenBack,
  );

export const chatsNotStarted = (
  seen: Messages & Chats,
): ReadonlyArray<ChatSeen> => {
  const known = new Set(chatsSeen(seen).map(({ chatId }) => chatId));
  return messagesToSendSeen(seen).flatMap(
    ({ start, isTakenBack, ...first }) => {
      if (start === null || isTakenBack || known.has(first.chatId)) return [];
      known.add(first.chatId);
      return [
        {
          ...chatAsked({ ...first, ...start }),
          status: 'Resting' as const,
          prompts: [],
        },
      ];
    },
  );
};

export const chatOrNotStarted = (
  seen: Messages & Chats,
  which: string,
): ChatSeen | null =>
  chatSeen(seen, which) ??
  chatsNotStarted(seen).find(({ chatId }) => chatId === which) ??
  null;

export const percentOf = (
  files: ReadonlyArray<Pick<FileToSend, 'fileId' | 'bytes' | 'isThere'>>,
  arrived: Arrived,
) => {
  const all = files.reduce((sum, { bytes }) => sum + bytes, 0);
  const there = files.reduce(
    (sum, { fileId, bytes, isThere }) =>
      sum + (isThere ? bytes : (arrived.get(fileId) ?? 0)),
    0,
  );
  return all === 0 ? 0 : Math.floor((100 * there) / all);
};
