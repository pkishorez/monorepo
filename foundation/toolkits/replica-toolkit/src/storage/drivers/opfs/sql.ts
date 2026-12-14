import type { IndexFields, RowFilter } from '../../../contract/index.js';

export const TABLES = 'replica_tables';
export const META = 'replica_meta';

export const SETUP = [
  `CREATE TABLE IF NOT EXISTS ${TABLES} (id INTEGER PRIMARY KEY AUTOINCREMENT, path TEXT NOT NULL UNIQUE)`,
  `CREATE TABLE IF NOT EXISTS ${META} (tid INTEGER NOT NULL, key TEXT NOT NULL, value TEXT NOT NULL, PRIMARY KEY (tid, key))`,
];

export const quote = (name: string) => `"${name.replaceAll('"', '""')}"`;

export const rowsOf = (id: number) => quote(`r${id}`);

const fieldOf = (field: string) =>
  `json_extract(value, '$."${field.replaceAll("'", "''")}"')`;

export const createIndex = (id: number, fields: IndexFields) =>
  `CREATE INDEX IF NOT EXISTS ${quote(`r${id}:${JSON.stringify(fields)}`)} ON ${rowsOf(id)} (${fields.map(fieldOf).join(', ')})`;

type Bound = string | number;

const typeOf = (field: string) =>
  `json_type(value, '$."${field.replaceAll("'", "''")}"')`;

const clauseOf = (
  field: string,
  value: unknown,
  parameters: Array<Bound>,
): string => {
  if (value === null || value === undefined) return `${fieldOf(field)} IS NULL`;
  if (typeof value === 'boolean')
    return `${typeOf(field)} = '${value ? 'true' : 'false'}'`;
  if (typeof value === 'string') {
    parameters.push(value);
    return `${typeOf(field)} = 'text' AND ${fieldOf(field)} = ?`;
  }
  if (typeof value === 'number' && Number.isFinite(value)) {
    parameters.push(value);
    return `${typeOf(field)} IN ('integer', 'real') AND ${fieldOf(field)} = ?`;
  }
  return '0';
};

export const whereOf = (filter: RowFilter) => {
  const parameters: Array<Bound> = [];
  const tuples = filter.values.map((tuple) =>
    filter.index
      .map((field, at) => `(${clauseOf(field, tuple[at], parameters)})`)
      .join(' AND '),
  );
  return {
    sql:
      tuples.length === 0
        ? '0'
        : tuples.map((each) => `(${each})`).join(' OR '),
    parameters,
  };
};
