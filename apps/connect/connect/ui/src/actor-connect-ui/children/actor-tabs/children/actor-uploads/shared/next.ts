import type { InstanceOf } from '@kestack/kabuki/types';
import type { FileToSend } from '../../../../../../replica/index.ts';
import {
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
  if (self.data.files.value._tag === 'Pending') return [];
  const onTheirWay = new Set(
    filesToSendSeen(self)
      .filter(({ isThere }) => !isThere)
      .map(({ fileId }) => fileId),
  );
  const seen = new Set<string>();
  return messagesToSendSeen(self).flatMap(
    ({ chatId, promptId, files, isTakenBack }) => {
      if (isTakenBack || seen.has(chatId)) return [];
      seen.add(chatId);
      return files.some(({ fileId }) => onTheirWay.has(fileId))
        ? []
        : [promptId];
    },
  );
};
