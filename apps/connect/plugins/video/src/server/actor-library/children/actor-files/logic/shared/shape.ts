import { Schema } from 'effect';
import { Actor } from '@kestack/kabuki';
import { Disk } from '../../../../../services/disk/contract/index.ts';

export const FilesShape = Actor.define('Files', {
  description:
    "The files of the videos on this Computer's Disk: it removes a deleted video's work and assets",
  requires: [Disk],
  props: { removing: Schema.Array(Schema.String) },
  message: { Removed: { id: Schema.String } },
  emits: { Removed: { id: Schema.String } },
});
