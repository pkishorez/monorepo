import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { Project, Session } from '../../../contract/index.ts';
import { codeTable, HarnessSetting, RawRecord } from '../index.ts';

it('keeps the code table safe to ship', async () => {
  await expectTableShippable(codeTable, './table.snapshot.json');
});

it('reads a Raw Record at every version it could have been stored at', async () => {
  await expectUpgradable(RawRecord);
});

it('reads a Harness Setting at every version it could have been stored at', async () => {
  await expectUpgradable(HarnessSetting);
});

it('reads a Session and a Project at every version they could have been stored at', async () => {
  await expectUpgradable(Session);
  await expectUpgradable(Project);
});
