import {
  SQLiteChangesMismatch,
  type SQLiteRow,
  type SQLiteStatement,
} from '../../shared/database/index.js';
import type { Failure, Op, Reply } from './protocol.js';

/*
 * The worker's half: answers each ask on SQLite files it opens once and
 * keeps open. Where the files live is the Engine's: SQLite's OPFS pool in
 * the worker, a test's in-memory files in Node.
 */

/** One open SQLite database, as SQLite's own wasm build gives it. */
export interface Connection {
  exec(options: {
    readonly sql: string;
    readonly bind?: readonly unknown[];
    readonly rowMode?: 'object';
    readonly returnValue?: 'resultRows';
  }): unknown;
  changes(): number;
  selectValue(sql: string): unknown;
  close(): void;
}

/** Where the files live: opens one, names them all, deletes one. */
export interface Engine {
  readonly open: (file: string) => Connection;
  readonly names: () => readonly string[];
  readonly remove: (file: string) => void;
}

const failureOf = (cause: unknown): Failure =>
  cause instanceof SQLiteChangesMismatch
    ? {
        name: 'SQLiteChangesMismatch',
        message: cause.message,
        index: cause.index,
      }
    : cause instanceof Error
      ? { name: cause.name, message: cause.message }
      : { name: 'Error', message: String(cause) };

const rollback = (connection: Connection) => {
  try {
    connection.exec({ sql: 'ROLLBACK' });
  } catch {
    return;
  }
};

const transaction = (
  connection: Connection,
  statements: readonly SQLiteStatement[],
) => {
  connection.exec({ sql: 'BEGIN IMMEDIATE' });
  try {
    for (const [index, statement] of statements.entries()) {
      connection.exec({ sql: statement.sql, bind: statement.parameters ?? [] });
      if (
        statement.expectedChanges !== undefined &&
        connection.changes() !== statement.expectedChanges
      )
        throw new SQLiteChangesMismatch(index);
    }
    connection.exec({ sql: 'COMMIT' });
  } catch (cause) {
    rollback(connection);
    throw cause;
  }
};

/** Answers asks on `engine`'s files, opening each file once. */
export const serve = (engine: Engine) => {
  const open = new Map<string, Connection>();
  const connectionOf = (file: string) => {
    let connection = open.get(file);
    if (connection === undefined) {
      connection = engine.open(file);
      open.set(file, connection);
    }
    return connection;
  };
  const close = (file: string) => {
    open.get(file)?.close();
    open.delete(file);
  };
  const answer = (op: Op) => {
    switch (op._tag) {
      case 'Run': {
        const connection = connectionOf(op.file);
        connection.exec({ sql: op.sql, bind: op.parameters });
        return { changes: connection.changes() };
      }
      case 'All':
        return connectionOf(op.file).exec({
          sql: op.sql,
          bind: op.parameters,
          rowMode: 'object',
          returnValue: 'resultRows',
        }) as SQLiteRow[];
      case 'Transaction':
        transaction(connectionOf(op.file), op.statements);
        return null;
      case 'Files':
        return engine.names();
      case 'Bytes': {
        if (!engine.names().includes(op.file)) return 0;
        const connection = connectionOf(op.file);
        return (
          Number(connection.selectValue('PRAGMA page_count')) *
          Number(connection.selectValue('PRAGMA page_size'))
        );
      }
      case 'Remove':
        close(op.file);
        engine.remove(op.file);
        return null;
    }
  };
  return (op: Op): Reply => {
    try {
      return { _tag: 'Done', value: answer(op) };
    } catch (cause) {
      return { _tag: 'Failed', failure: failureOf(cause) };
    }
  };
};
