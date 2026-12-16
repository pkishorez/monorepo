import { it } from 'vitest';
import { expectContractShippable } from '@kestack/rpc-toolkit/snapshot/vitest';
import { LibraryPlugin } from '../plugin.ts';

it('keeps the actions safe to ship', async () => {
  await expectContractShippable(
    LibraryPlugin.rpc,
    '../../actions.snapshot.json',
  );
});
