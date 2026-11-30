import type { QueryResult } from '@kestack/kabuki/query';
import type { ReplicaFailure } from '../../shared/define/index.js';
import type { ScopeState } from '../shared/instance/index.js';

/*
 * A Read's answer, as a Kabuki QueryResult, worked out from its rows and the
 * cursor rows of the scopes it opened. Only scopes a Strategy keeps fresh
 * count: a local Collection always is.
 *
 * - Failure  an Instance it read closed, with no rows; its query could not
 *            load, or the Store could not read a scope it opened; or a
 *            scope's Strategy is failing: its last problem, and the rows.
 * - Pending  no rows, and a scope has never synced on this device.
 * - Success  the rows, `stale` while a scope has not answered since this
 *            tab opened it, unless another tab fetches it and it has
 *            synced; `fetching` while such a scope is fetched, here with
 *            its Gate open or in another tab; `at` when the oldest last
 *            answered.
 */

/** What a Read sets: its rows, or why it has none yet. */
export type ReadResult<Row> = QueryResult<
  ReadonlyArray<Row>,
  ReplicaFailure,
  never
>;

const fresh = (scope: ScopeState) => {
  const checkedAt = scope.cursor?.checkedAt ?? null;
  if (checkedAt === null) return false;
  return checkedAt >= scope.openedAt || scope.elsewhere;
};

/** Someone fetches it: this tab, its Gate open, or another tab. */
const fetched = (scope: ScopeState) => scope.gate || scope.elsewhere;

const failure = <Row>(
  message: string,
  value: ReadonlyArray<Row> | null,
  fetching: boolean,
  failures: number,
): ReadResult<Row> => ({
  _tag: 'Failure',
  error: { _tag: 'ReplicaFailure', message },
  value,
  fetching,
  failures,
});

export const resultOf = <Row>(read: {
  readonly rows: ReadonlyArray<Row>;
  readonly scopes: ReadonlyArray<ScopeState>;
  readonly openedAt: number;
  /** Why its query could not load, if it could not. */
  readonly failed: string | null;
  /** Why what it read is gone: an Instance it read closed. */
  readonly closed: string | null;
}): ReadResult<Row> => {
  const { rows } = read;
  if (read.closed !== null) return failure(read.closed, null, false, 1);
  if (read.failed !== null) return failure(read.failed, rows, false, 1);
  // Until a scope is read from the Store again, what it shows may be short.
  const unread = read.scopes.find(({ unread }) => unread !== null);
  if (unread !== undefined) return failure(unread.unread!, rows, false, 1);
  const scopes = read.scopes.filter(({ syncs }) => syncs);
  const failing = scopes.filter(({ cursor }) => cursor?.problem);
  if (failing.length > 0)
    return failure(
      failing[0]!.cursor!.problem!,
      rows,
      failing.some(fetched),
      Math.max(...failing.map(({ cursor }) => cursor!.failures)),
    );
  const neverSynced = scopes.some(
    ({ cursor }) => (cursor?.checkedAt ?? null) === null,
  );
  if (rows.length === 0 && neverSynced) return { _tag: 'Pending' };
  const behind = scopes.filter((scope) => !fresh(scope));
  const checked = scopes.map(({ cursor }) => cursor?.checkedAt ?? 0);
  return {
    _tag: 'Success',
    value: rows,
    fetching: behind.some(fetched),
    placeholder: false,
    stale: behind.length > 0,
    at: checked.length === 0 ? read.openedAt : Math.min(...checked),
  };
};
