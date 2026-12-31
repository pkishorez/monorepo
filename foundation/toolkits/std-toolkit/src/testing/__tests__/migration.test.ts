import { mkdir, mkdtemp, readFile, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  first,
  second,
  third,
  toV2,
  V1,
  V2,
} from '../../db/migrations/__tests__/tables.js';
import { Migrations } from '../../db/migrations/index.js';
import { TableSnapshot } from '../../snapshot/index.js';
import { expectMigration, expectTableShippable } from '../index.js';

const users = [
  { userId: 'a', name: 'Ana', department: 'Ops' },
  { userId: 'b', name: 'Ben', department: 'Ops' },
];

describe('expectMigration', () => {
  it('passes for the rows a step makes, in any order', () =>
    expectMigration(toV2, {
      given: { users, notes: [{ noteId: 'n', body: 'kept' }] },
      expected: {
        users: [
          { userId: 'b', fullName: 'Ben', departmentId: 'ops' },
          { userId: 'a', fullName: 'Ana', departmentId: 'ops' },
        ],
        departments: [{ departmentId: 'ops', name: 'OPS' }],
        notes: [{ noteId: 'n', body: 'kept' }],
      },
    }));

  it('fails for a row that is missing, and for one it was not told of', async () => {
    await expect(
      expectMigration(toV2, { given: {}, expected: { users: [] } }),
    ).resolves.toBeUndefined();
    await expect(
      expectMigration(toV2, { given: { users }, expected: {} }),
    ).rejects.toThrow();
  });

  it('fails for a step that makes other rows the second time', async () => {
    let made = 0;
    const step = Migrations.step(V1, V2, {
      users: () => ({
        departments: { departmentId: `d${made++}`, name: 'x' },
      }),
      notes: 'drop',
      logs: 'drop',
      settings: 'drop',
    });
    await expect(
      expectMigration(step, {
        given: { users: users.slice(0, 1) },
        expected: { departments: { departmentId: 'd0', name: 'x' } },
      }),
    ).rejects.toThrow();
  });
});

const write = async (path: string, table: typeof V1 | typeof V2) => {
  await mkdir(join(path, '..'), { recursive: true });
  await writeFile(
    path,
    JSON.stringify(
      await import('effect').then(({ Effect }) =>
        Effect.runPromise(
          TableSnapshot.serialize(TableSnapshot.capture(table)),
        ),
      ),
    ),
  );
};

const folder = () => mkdtemp(join(tmpdir(), 'std-toolkit-'));

describe('expectTableShippable with migrations', () => {
  it('checks every older version against the file it shipped with', async () => {
    const at = await folder();
    await write(join(at, 'table.json'), V2);
    await write(join(at, 'migrations/v1/table.json'), V1);
    await expectTableShippable(second, join(at, 'table.json'));

    const older = join(at, 'migrations/v1/table.json');
    const text = await readFile(older, 'utf8');
    await writeFile(older, text.replaceAll('"line"', '"text"'));
    await expect(
      expectTableShippable(second, join(at, 'table.json')),
    ).rejects.toThrow(/Table "app" is not safe to ship/);
  });

  it('refuses a table with older versions on its own', async () => {
    const at = await folder();
    await expect(
      expectTableShippable(V2, join(at, 'table.json')),
    ).rejects.toThrow(/pass its migrations/);
  });

  it('takes a table of one version either way', async () => {
    const at = await folder();
    await write(join(at, 'table.json'), V1);
    await expectTableShippable(V1, join(at, 'table.json'));
    await expectTableShippable(first, join(at, 'table.json'));
  });

  it('never lets a step be edited out of what it joins', async () => {
    const at = await folder();
    await expect(
      expectTableShippable(
        Migrations.make(third.table, {
          v1: second.steps['v1'],
          v2: second.steps['v1'],
        } as never),
        join(at, 'table.json'),
      ),
    ).rejects.toThrow();
  });
});
