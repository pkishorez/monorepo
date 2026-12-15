import type { RowFilter, StoredRow } from '../../../contract/index.js';
import { ID_FIELD } from './sync/index.js';
import type { PartitionDef, PartKey, RowCodec } from './sync/index.js';

type Fields = ReadonlyArray<string>;

const STORED_ROW = '$row';

export const storedFieldOf = (field: string): string => `$${field}`;

const isIdOnly = (fields: Fields) =>
  fields.length === 1 && fields[0] === ID_FIELD;

const fieldOf = (value: unknown, field: string) =>
  typeof value === 'object' && value !== null
    ? (value as Record<string, unknown>)[field]
    : undefined;

export const indexesOf = (
  partitions: ReadonlyArray<{ readonly fields: Fields | null }>,
): ReadonlyArray<Fields> =>
  partitions.flatMap(({ fields }) =>
    fields === null || isIdOnly(fields) ? [] : [fields.map(storedFieldOf)],
  );

export const filterOf = (
  partitions: ReadonlyArray<PartitionDef<any, any, any>>,
  key: PartKey,
): RowFilter | { readonly id: string } | undefined => {
  if (key.index < 0) return undefined;
  const fields = partitions[key.index]?.fields ?? null;
  if (fields === null) return undefined;
  if (isIdOnly(fields)) return { id: String(key.values[0]) };
  return { index: fields.map(storedFieldOf), values: [key.values] };
};

export interface Layout {
  readonly toStored: (row: object) => StoredRow;
  readonly fromStored: (value: unknown) => object | undefined;
}

export const layoutOf = (
  codec: RowCodec<any>,
  partitions: ReadonlyArray<PartitionDef<any, any, any>>,
): Layout => {
  const fields = [...new Set(partitions.flatMap(({ fields }) => fields ?? []))];
  return {
    toStored: (row) => {
      const id = codec.id(row);
      const value: Record<string, unknown> = {
        [STORED_ROW]: codec.encode(row),
      };
      for (const field of fields)
        value[storedFieldOf(field)] =
          field === ID_FIELD
            ? id
            : ((row as Record<string, unknown>)[field] ?? null);
      return { id, value };
    },
    fromStored: (value) => {
      try {
        return codec.decode(fieldOf(value, STORED_ROW)) as object;
      } catch {
        return undefined;
      }
    },
  };
};
