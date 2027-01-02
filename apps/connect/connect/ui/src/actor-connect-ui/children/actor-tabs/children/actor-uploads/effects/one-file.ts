import { Effect } from 'effect';
import type { SelfOf } from '@kestack/kabuki/types';
import { FilesToSend } from '../../../../../../replica/index.ts';
import type { FileToSend } from '../../../../../../replica/index.ts';
import { filesToSendSeen, onComputer } from '../../../shared/index.ts';
import type { UploadsShape } from '../shape.ts';

export type Self = SelfOf<typeof UploadsShape>;

export const LOST = { isLost: true, why: 'This device no longer has it.' };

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
