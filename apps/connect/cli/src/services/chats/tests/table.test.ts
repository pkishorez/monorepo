import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { chatsTable } from '../real/index.js';
import { ApprovalSchema, ChatSchema, EventSchema } from '../real/table.js';

it('keeps the chats table safe to ship', async () => {
  await expectTableShippable(chatsTable, './chats-table.snapshot.json');
});

it('reads each record at every version it could have been stored at', async () => {
  await expectUpgradable(ChatSchema);
  await expectUpgradable(EventSchema);
  await expectUpgradable(ApprovalSchema);
});
