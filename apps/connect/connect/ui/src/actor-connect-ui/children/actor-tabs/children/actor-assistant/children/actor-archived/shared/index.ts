import type { InstanceOf } from '@kestack/kabuki/types';
import { chatsSeen } from '../../../../../shared/index.ts';
import type { ArchivedShape } from '../shape.ts';

type Self = InstanceOf<typeof ArchivedShape>;

export const chatsArchived = (seen: Pick<Self, 'data'>) =>
  chatsSeen(seen).filter(({ isArchived }) => isArchived);

export const deletedLine = (deleted: Self['model']['deleted']) =>
  deleted.length === 1
    ? `“${deleted[0]?.title}” is deleted.`
    : `${deleted.length} chats are deleted.`;
