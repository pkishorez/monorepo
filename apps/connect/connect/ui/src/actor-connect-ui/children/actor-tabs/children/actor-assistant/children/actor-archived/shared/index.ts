import type { InstanceOf } from '@kestack/kabuki/types';
import type { ArchivedShape } from '../shape.ts';

type Self = InstanceOf<typeof ArchivedShape>;

export const deletedLine = (deleted: Self['model']['deleted']) =>
  deleted.length === 1
    ? `“${deleted[0]?.title}” is deleted.`
    : `${deleted.length} chats are deleted.`;
