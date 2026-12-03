import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { NoteRecord, notesTable } from '../index.ts';

it('keeps the notes table safe to ship', async () => {
  await expectTableShippable(notesTable, './table.snapshot.json');
});

it('reads a Note at every version it could have been stored at', async () => {
  await expectUpgradable(NoteRecord);
});
