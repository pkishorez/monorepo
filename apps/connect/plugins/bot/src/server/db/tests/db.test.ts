import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { Chat, Message } from '../../../contract/index.ts';
import { botTable, claudeTable, ResumeRecord } from '../index.ts';

it('keeps the bot table safe to ship', async () => {
  await expectTableShippable(botTable, './table.snapshot.json');
});

it('keeps the claude table safe to ship', async () => {
  await expectTableShippable(claudeTable, './claude.snapshot.json');
});

it('reads a Chat at every version it could have been stored at', async () => {
  await expectUpgradable(Chat);
});

it('reads a Message at every version it could have been stored at', async () => {
  await expectUpgradable(Message);
});

it('reads a Resume at every version it could have been stored at', async () => {
  await expectUpgradable(ResumeRecord);
});
