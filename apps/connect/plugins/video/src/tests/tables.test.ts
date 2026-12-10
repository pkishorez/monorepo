import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { VideoRecord, videosTable } from '../tables.ts';

it('keeps the videos table safe to ship', async () => {
  await expectTableShippable(videosTable, './table.snapshot.json');
});

it('reads a Video at every version it could have been stored at', async () => {
  await expectUpgradable(VideoRecord);
});
