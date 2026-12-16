import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { captureContract, parseContract, serializeContract } from '../index.ts';
import { expectContractShippable } from '../vitest.ts';

const v1 = RpcGroup.make(
  Rpc.make('read', { payload: { id: Schema.String }, success: Schema.String }),
);
const quiet = v1.add(Rpc.make('ping'));
const breaking = RpcGroup.make(
  Rpc.make('read', { payload: { key: Schema.String }, success: Schema.String }),
);

const withUpdate = async (
  mode: 'all' | 'none',
  body: () => Promise<void>,
): Promise<void> => {
  const state = expect.getState().snapshotState as unknown as {
    _updateSnapshot: string;
  };
  const previous = state._updateSnapshot;
  state._updateSnapshot = mode;
  try {
    await body();
  } finally {
    state._updateSnapshot = previous;
  }
};

const asIfUpdating = (body: () => Promise<void>) => withUpdate('all', body);

const breakingOnPurpose = async <A>(body: () => Promise<A>): Promise<A> => {
  process.env['CONTRACT_BREAK'] = '1';
  try {
    return await body();
  } finally {
    delete process.env['CONTRACT_BREAK'];
  }
};

const wouldWriteWhenTheRunEnds = async (check: () => Promise<void>) => {
  let actual: string | undefined;
  await withUpdate('none', () =>
    check().catch((thrown: { readonly actual?: string }) => {
      actual = thrown.actual;
    }),
  );
  return actual === undefined ? undefined : parseContract(JSON.parse(actual));
};

let dir: string;
let file: string;

beforeEach(async () => {
  dir = await mkdtemp(join(tmpdir(), 'contract-'));
  file = join(dir, 'api.snapshot.json');
  await writeFile(file, serializeContract(captureContract(v1)));
});
afterEach(() => rm(dir, { recursive: true, force: true }));

describe('expectContractShippable', () => {
  it('writes a missing file at generation 1', async () => {
    const missing = await wouldWriteWhenTheRunEnds(() =>
      expectContractShippable(v1, join(dir, 'missing.snapshot.json')),
    );
    expect(missing).toEqual(captureContract(v1));
    expect(missing?.generation).toBe(1);
  });

  it('passes when the group matches its file', async () => {
    await expectContractShippable(v1, file);
  });

  it('fails on a quiet change, to be written at the same generation', async () => {
    await expect(expectContractShippable(quiet, file)).rejects.toThrow(
      /quiet     ping: a new call[\s\S]*Run vitest with -u to accept them at generation 1/,
    );
    const next = await wouldWriteWhenTheRunEnds(() =>
      expectContractShippable(quiet, file),
    );
    expect(next?.generation).toBe(1);
    expect(Object.keys(next?.rpcs ?? {})).toEqual(['ping', 'read']);
  });

  it('refuses a breaking change, even with -u, and leaves the file', async () => {
    const before = await readFile(file, 'utf8');
    await asIfUpdating(() =>
      expect(expectContractShippable(breaking, file)).rejects.toThrow(
        /Breaking changes against[\s\S]*breaking  read payload.id: a field was removed[\s\S]*CONTRACT_BREAK=1/,
      ),
    );
    expect(await readFile(file, 'utf8')).toBe(before);
  });

  it('takes a breaking change with CONTRACT_BREAK=1 and -u, one generation up', async () => {
    const next = await breakingOnPurpose(() =>
      wouldWriteWhenTheRunEnds(() => expectContractShippable(breaking, file)),
    );
    expect(next?.generation).toBe(2);
    expect(next?.rpcs['read']?.payload).toMatchObject({
      fields: [{ name: 'key' }],
    });
  });

  it('fails on a file it cannot read, and -u does not replace it', async () => {
    await writeFile(file, '{"format":2}');
    await asIfUpdating(() =>
      expect(expectContractShippable(v1, file)).rejects.toThrow(
        /cannot be read as a contract snapshot/,
      ),
    );
  });
});
