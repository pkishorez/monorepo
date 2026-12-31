import { Effect } from 'effect';
import {
  canonical,
  type ContractFailure,
  type StdTableContract,
  type StoredItem,
} from '../../std-table/index.js';

const BATCH = 25;

const target = ({ pk, sk }: StoredItem) => `${pk}\0${sk}`;

const isSame = (left: StoredItem, right: StoredItem) =>
  left.meta._e === right.meta._e &&
  left.meta._d === right.meta._d &&
  canonical(left.data) === canonical(right.data);

const clash = (item: StoredItem) =>
  `${item.meta._e} ${item.pk} ${item.sk}: two old rows made this new row, with other values`;

const NEW = { kind: 'not-exists' } as const;

const writeOne = (contract: StdTableContract, item: StoredItem) =>
  contract.writeItem({ item, condition: NEW }).pipe(
    Effect.as<string | null>(null),
    Effect.catchTag('ConditionFailure', () =>
      Effect.map(
        contract.getItem({ pk: item.pk, sk: item.sk }, { consistent: true }),
        (found) => (found !== null && isSame(found, item) ? null : clash(item)),
      ),
    ),
  );

export const writeRows = (
  contract: StdTableContract,
  items: readonly StoredItem[],
): Effect.Effect<readonly string[], ContractFailure> =>
  Effect.gen(function* () {
    const clashes: string[] = [];
    const rows = new Map<string, StoredItem>();
    for (const item of items) {
      const same = rows.get(target(item));
      if (same === undefined) rows.set(target(item), item);
      else if (!isSame(same, item)) clashes.push(clash(item));
    }
    const all = [...rows.values()];
    for (let at = 0; at < all.length; at += BATCH) {
      const batch = all.slice(at, at + BATCH);
      const together = yield* contract
        .transactWriteItems(
          batch.map((item) => ({ kind: 'put', item, condition: NEW })),
        )
        .pipe(Effect.result);
      if (together._tag === 'Success') continue;
      const found = yield* Effect.forEach(batch, (item) =>
        writeOne(contract, item),
      );
      clashes.push(...found.filter((each) => each !== null));
    }
    return clashes;
  });
