import { it } from 'vitest';
import { expectContractShippable } from '@kestack/rpc-toolkit/snapshot/vitest';
import { AgentsApi, ChatsApi } from '../api.js';

it('keeps the agents line safe to ship', async () => {
  await expectContractShippable(AgentsApi, '../agents.snapshot.json');
});

it('keeps the chats line safe to ship', async () => {
  await expectContractShippable(ChatsApi, '../chats.snapshot.json');
});
