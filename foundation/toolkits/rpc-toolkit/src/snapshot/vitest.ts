import { readFile } from 'node:fs/promises';
import { dirname, resolve } from 'node:path';
import type { RpcGroup } from 'effect/rpc';
import { expect } from 'vitest';
import { captureContract } from './capture.ts';
import { diffContract, renderContractChanges } from './diff.ts';
import {
  type ContractSnapshot,
  parseContract,
  serializeContract,
} from './document.ts';

const readPrior = async (
  path: string,
  file: string,
): Promise<ContractSnapshot | undefined> => {
  let source: string;
  try {
    source = await readFile(path, 'utf8');
  } catch (cause) {
    if ((cause as { code?: string }).code === 'ENOENT') return undefined;
    throw cause;
  }
  try {
    return parseContract(JSON.parse(source));
  } catch (cause) {
    throw new Error(
      `${file} cannot be read as a contract snapshot, so changes cannot be checked against it. Running vitest with -u does not replace it. Restore it from version control.`,
      { cause },
    );
  }
};

/**
 * The one test a contract needs: it fails unless the group still matches its
 * committed snapshot file.
 *
 * A missing file is written at generation 1. A quiet change is written by
 * `vitest -u`, keeping the generation. A breaking change is refused, even with
 * `-u`, unless `CONTRACT_BREAK=1` is set too: then it is written and the
 * generation goes up by one.
 */
export async function expectContractShippable(
  group: RpcGroup.RpcGroup<any>,
  file: string,
): Promise<void> {
  const { testPath } = expect.getState();
  const path =
    testPath === undefined ? resolve(file) : resolve(dirname(testPath), file);
  const prior = await readPrior(path, file);
  if (prior === undefined) {
    await expect(serializeContract(captureContract(group))).toMatchFileSnapshot(
      path,
    );
    return;
  }
  const changes = diffContract(prior, captureContract(group));
  if (changes.length === 0) return;
  const breaks = changes.some(({ impact }) => impact === 'breaking');
  if (breaks && process.env['CONTRACT_BREAK'] !== '1') {
    throw new Error(
      [
        `Breaking changes against ${file}:`,
        '',
        renderContractChanges(changes),
        '',
        'An older side and a newer one would no longer understand each other. Undo the change, or make it quiet: a new call, a new optional field, or a new member of an open union. To break it on purpose, run vitest with -u and CONTRACT_BREAK=1: the generation goes up by one, and older sides are told to update.',
      ].join('\n'),
    );
  }
  const generation = prior.generation + (breaks ? 1 : 0);
  const message = [
    `${file} no longer matches the contract:`,
    '',
    renderContractChanges(changes),
    '',
    breaks
      ? `Run vitest with -u and CONTRACT_BREAK=1 to write it at generation ${generation}.`
      : `These changes are quiet. Run vitest with -u to accept them at generation ${generation}.`,
  ].join('\n');
  await expect(
    serializeContract(captureContract(group, generation)),
    message,
  ).toMatchFileSnapshot(path);
}
