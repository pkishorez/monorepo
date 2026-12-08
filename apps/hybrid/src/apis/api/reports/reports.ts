/*
 * The self-test's runs, as each device reported them, in the Worker's D1
 * database: the latest 50 are listed. A run reported again replaces the
 * one before.
 */

export interface Report {
  readonly runId: string;
  readonly platform: string;
  readonly userAgent: string;
  readonly results: ReadonlyArray<unknown>;
  readonly at: number;
}

export const REPORTS_TABLE = `CREATE TABLE IF NOT EXISTS reports (
  run_id TEXT PRIMARY KEY,
  platform TEXT NOT NULL,
  user_agent TEXT NOT NULL,
  results TEXT NOT NULL,
  at INTEGER NOT NULL
)`;

/** A report as it is posted, or why it is not one. */
export const readReport = (value: unknown): Omit<Report, 'at'> | string => {
  if (typeof value !== 'object' || value === null) return 'Not a JSON object';
  const { runId, platform, userAgent, results } = value as Record<
    string,
    unknown
  >;
  if (typeof runId !== 'string' || runId === '') return 'No runId';
  if (typeof platform !== 'string') return 'No platform';
  if (typeof userAgent !== 'string') return 'No userAgent';
  if (!Array.isArray(results)) return 'No results';
  return { runId, platform, userAgent, results };
};

export const save = async (db: D1Database, report: Omit<Report, 'at'>) => {
  await db
    .prepare(
      `INSERT OR REPLACE INTO reports (run_id, platform, user_agent, results, at)
       VALUES (?1, ?2, ?3, ?4, ?5)`,
    )
    .bind(
      report.runId,
      report.platform,
      report.userAgent,
      JSON.stringify(report.results),
      Date.now(),
    )
    .run();
};

export const latest = async (db: D1Database): Promise<Report[]> => {
  const { results } = await db
    .prepare(
      `SELECT run_id, platform, user_agent, results, at FROM reports ORDER BY at DESC LIMIT 50`,
    )
    .all<{
      run_id: string;
      platform: string;
      user_agent: string;
      results: string;
      at: number;
    }>();
  return results.map((row) => ({
    runId: row.run_id,
    platform: row.platform,
    userAgent: row.user_agent,
    results: JSON.parse(row.results) as unknown[],
    at: row.at,
  }));
};
