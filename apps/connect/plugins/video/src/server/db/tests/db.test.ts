import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { Detail, LogLine, Video, videoTable } from '../index.ts';

it('keeps the video table safe to ship', async () => {
  await expectTableShippable(videoTable, './table.snapshot.json');
});

it('reads a Video at every version it could have been stored at', async () => {
  await expectUpgradable(Video);
});

it('reads a Detail at every version it could have been stored at', async () => {
  await expectUpgradable(Detail);
});

it('reads a LogLine at every version it could have been stored at', async () => {
  await expectUpgradable(LogLine);
});
