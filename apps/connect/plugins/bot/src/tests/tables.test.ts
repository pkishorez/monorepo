import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import {
  ApprovalRecord,
  BotRecord,
  botTable,
  EntryRecord,
  SessionRecord,
  SettingsRecord,
} from '../tables.ts';

it('keeps the bot table safe to ship', async () => {
  await expectTableShippable(botTable, './table.snapshot.json');
});

it('reads every record at every version it could have been stored at', async () => {
  for (const record of [
    BotRecord,
    SessionRecord,
    EntryRecord,
    ApprovalRecord,
    SettingsRecord,
  ])
    await expectUpgradable(record);
});
