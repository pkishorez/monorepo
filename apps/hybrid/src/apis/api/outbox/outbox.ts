/*
 * What the sync endpoint received, one row per Idempotency-Key, in the
 * Worker's D1 database: how many times it was tried, how many of those
 * were accepted (more than one is a duplicate the key caught), and the
 * body first accepted. A try is refused while the key's tries are within
 * the `fail` the request asks for.
 */

export interface Receipt {
  readonly key: string;
  readonly attempts: number;
  readonly deliveries: number;
  readonly body: string | null;
  readonly firstAt: number;
  readonly lastAt: number;
}

export const OUTBOX_TABLE = `CREATE TABLE IF NOT EXISTS outbox (
  key TEXT PRIMARY KEY,
  attempts INTEGER NOT NULL,
  deliveries INTEGER NOT NULL,
  body TEXT,
  first_at INTEGER NOT NULL,
  last_at INTEGER NOT NULL
)`;

/** One try of `key`: counted, then refused with `status` while within `fail`, else accepted once more. */
export const attempt = async (
  db: D1Database,
  key: string,
  body: string,
  fail: number,
  status: number,
) => {
  const now = Date.now();
  const tried = await db
    .prepare(
      `INSERT INTO outbox (key, attempts, deliveries, body, first_at, last_at)
       VALUES (?1, 1, 0, NULL, ?2, ?2)
       ON CONFLICT (key) DO UPDATE SET attempts = attempts + 1, last_at = ?2
       RETURNING attempts`,
    )
    .bind(key, now)
    .first<{ attempts: number }>();
  const attempts = tried?.attempts ?? 1;
  if (attempts <= fail) return { status, attempts, deliveries: null };
  const accepted = await db
    .prepare(
      `UPDATE outbox SET deliveries = deliveries + 1, body = COALESCE(body, ?2)
       WHERE key = ?1 RETURNING deliveries`,
    )
    .bind(key, body)
    .first<{ deliveries: number }>();
  return { status: 200, attempts, deliveries: accepted?.deliveries ?? 1 };
};

/** Every key received, the latest first. */
export const received = async (db: D1Database): Promise<Receipt[]> => {
  const { results } = await db
    .prepare(
      `SELECT key, attempts, deliveries, body, first_at AS firstAt, last_at AS lastAt
       FROM outbox ORDER BY last_at DESC LIMIT 200`,
    )
    .all<Receipt>();
  return results;
};

/** Forgets every key. */
export const reset = async (db: D1Database) => {
  await db.prepare('DELETE FROM outbox').run();
};
