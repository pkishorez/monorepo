import { it } from 'vitest';
import { expectContractShippable } from '@kestack/rpc-toolkit/snapshot/vitest';
import { TodosPlugin } from '../plugin.ts';

it('keeps the actions safe to ship', async () => {
  await expectContractShippable(TodosPlugin.rpc, '../../actions.snapshot.json');
});
