export const LEGACY_CONTRACT_TABLE = '_std_contract';

const table = `"${LEGACY_CONTRACT_TABLE}"`;

export const LegacySQL = {
  create: `CREATE TABLE IF NOT EXISTS ${table} (table_name TEXT PRIMARY KEY NOT NULL COLLATE NOCASE, mode TEXT NOT NULL, hash TEXT NOT NULL, snapshot TEXT NOT NULL)`,
  insert: `INSERT INTO ${table} (table_name, mode, hash, snapshot) VALUES (?, ?, ?, ?) ON CONFLICT (table_name) DO NOTHING`,
  exists: `SELECT 1 AS found FROM sqlite_master WHERE type = 'table' AND name = ? COLLATE NOCASE`,
  read: `SELECT mode, snapshot FROM ${table} WHERE table_name = ? COLLATE NOCASE`,
  remove: `DELETE FROM ${table} WHERE table_name = ? COLLATE NOCASE`,
  count: `SELECT count(*) AS n FROM ${table}`,
  drop: `DROP TABLE IF EXISTS ${table}`,
} as const;

export const LEGACY_CONTRACT_STORE = '_std_contract';
