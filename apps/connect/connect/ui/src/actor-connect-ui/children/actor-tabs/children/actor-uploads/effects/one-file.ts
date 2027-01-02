import { Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { FilesToSend } from '../../../../../../replica/index.ts';
import type { ChatFile, FileToSend } from '../../../../../../replica/index.ts';
import { filesToSendSeen, onComputer, there } from '../../../shared/index.ts';
import type { UploadsShape } from '../shape.ts';

export type Self = SelfOf<typeof UploadsShape>;

export const lost = ({ modified }: Pick<FileToSend, 'modified'>) =>
  modified === null
    ? ({
        fix: 'AddAgain',
        why: 'This device no longer has it. Remove it, and add it again.',
      } as const)
    : ({
        fix: 'ChooseAgain',
        why: 'This device no longer has it. Choose it again.',
      } as const);

export const oneFile = (self: Self, fileId: string) =>
  Effect.map(self.get, (now) => {
    const at = onComputer(now.props);
    return {
      file: filesToSendSeen(now).find((one) => one.fileId === fileId),
      which: { ...at, fileId },
      change: (to: Partial<FileToSend>) =>
        FilesToSend.effect.update(at, fileId, (file) => ({ ...file, ...to })),
    };
  });

export const chatFile = ({
  fileId,
  name,
  mediaType,
  bytes,
}: ChatFile): ChatFile => ({ fileId, name, mediaType, bytes });

export const reached = (self: Self) =>
  self
    .until(({ props }) => there(props) !== null)
    .pipe(Effect.map(({ props }) => there(props)!));
