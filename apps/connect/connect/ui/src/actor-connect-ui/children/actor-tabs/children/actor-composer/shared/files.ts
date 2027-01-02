import { LARGEST_FILE } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  chatOrNotStarted,
  filesToSendSeen,
  messagesToSendSeen,
  NEW_CHAT,
} from '../../../shared/index.ts';
import type { ComposerShape } from '../shape.ts';

type Now = Pick<InstanceOf<typeof ComposerShape>, 'props' | 'data'>;

export const placeNow = ({ props }: Pick<Now, 'props'>) =>
  props.chatId ?? NEW_CHAT;

export const filesNow = (now: Now) => {
  const waiting = new Set(
    messagesToSendSeen(now)
      .filter(({ isTakenBack }) => !isTakenBack)
      .flatMap(({ files }) => files.map(({ fileId }) => fileId)),
  );
  const place = placeNow(now);
  return filesToSendSeen(now).filter(
    (file) =>
      file.place === place &&
      file.promptId === null &&
      !waiting.has(file.fileId),
  );
};

export const takenBackHere = (now: Now) => {
  const place = placeNow(now);
  return messagesToSendSeen(now)
    .filter(
      ({ chatId, isTakenBack }) =>
        isTakenBack &&
        (chatOrNotStarted(now, chatId) === null ? NEW_CHAT : chatId) === place,
    )
    .map(({ promptId }) => promptId);
};

export const filesProblem = (now: Now) => {
  const file = filesNow(now).find(({ problem }) => problem !== null);
  return file?.problem == null ? null : `“${file.name}”: ${file.problem.why}`;
};

interface Given {
  readonly name: string;
  readonly bytes: number;
}

export const whyNotTaken = ({ name, bytes }: Given) => {
  if (bytes === 0) return `“${name}” is empty.`;
  return bytes > LARGEST_FILE ? `“${name}” is larger than 2 GB.` : null;
};

export const FOLDERS = 'Folders can’t be added. Add the files in them.';
