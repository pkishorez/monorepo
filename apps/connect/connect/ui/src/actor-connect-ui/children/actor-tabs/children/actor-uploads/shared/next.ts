import type { InstanceOf } from '@kestack/kabuki/types';
import type { FileToSend } from '../../../../../../replica/index.ts';
import {
  chatSeen,
  filesToSendSeen,
  messagesToSendSeen,
  there,
} from '../../../shared/index.ts';
import type { UploadsShape } from '../shape.ts';

type Self = Pick<InstanceOf<typeof UploadsShape>, 'props' | 'data'>;

const AT_ONCE = 3;

const nextOnes = (
  self: Pick<Self, 'data'>,
  isNext: (file: FileToSend) => boolean,
) =>
  filesToSendSeen(self)
    .filter((file) => file.problem === null && !file.isThere && isNext(file))
    .slice(0, AT_ONCE)
    .map(({ fileId }) => fileId);

export const toPrepare = (self: Pick<Self, 'data'>) =>
  nextOnes(self, ({ isReady }) => !isReady);

export const toUpload = (self: Self) =>
  there(self.props) === null ? [] : nextOnes(self, ({ isReady }) => isReady);

export const toSend = (self: Pick<Self, 'data'>) => {
  const there = new Set(
    filesToSendSeen(self)
      .filter(({ isThere }) => isThere)
      .map(({ fileId }) => fileId),
  );
  const seen = new Set<string>();
  return messagesToSendSeen(self).flatMap(
    ({ chatId, promptId, files, start, isTakenBack }) => {
      if (isTakenBack || seen.has(chatId)) return [];
      seen.add(chatId);
      const hasChat = start !== null || chatSeen(self, chatId) !== null;
      return hasChat && files.every(({ fileId }) => there.has(fileId))
        ? [promptId]
        : [];
    },
  );
};

export const toGiveBack = (self: Pick<Self, 'data'>) => {
  const { chats, sent } = self.data;
  if (chats.value._tag !== 'Success') return [];
  const known = new Set([
    ...chats.value.value.map(({ chatId }) => chatId),
    ...sent.value.flatMap((one) =>
      one.status === 'unreadable' ? [] : [one.args.chatId],
    ),
  ]);
  return messagesToSendSeen(self)
    .filter(
      ({ chatId, start, isTakenBack }) =>
        start === null && !isTakenBack && !known.has(chatId),
    )
    .map(({ promptId }) => promptId);
};
