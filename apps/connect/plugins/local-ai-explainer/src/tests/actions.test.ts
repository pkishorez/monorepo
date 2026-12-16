import { it } from 'vitest';
import { expectContractShippable } from '@kestack/rpc-toolkit/snapshot/vitest';
import { ExplainerPlugin } from '../plugin.ts';

it('keeps the actions safe to ship', async () => {
  await expectContractShippable(
    ExplainerPlugin.rpc,
    '../../actions.snapshot.json',
  );
});
