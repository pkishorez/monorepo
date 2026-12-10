import { it } from 'vitest';
import { expectUpgradable } from '@kestack/std-toolkit/eschema/testing';
import { expectTableShippable } from '@kestack/std-toolkit/snapshot/vitest';
import { TodoRecord, todosTable } from '../tables.ts';

it('keeps the todos table safe to ship', async () => {
  await expectTableShippable(todosTable, './table.snapshot.json');
});

it('reads a Todo at every version it could have been stored at', async () => {
  await expectUpgradable(TodoRecord);
});
