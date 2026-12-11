import type {
  SQLiteRow,
  SQLiteStatement,
  SQLiteValue,
} from '../../shared/database/index.js';

/*
 * What a page asks the pool's worker, and what it answers. Every ask is
 * whole, so it can go to the worker over any page that holds it: a write
 * of several statements is one `Transaction`, never a BEGIN sent alone.
 */

export type Op =
  | {
      readonly _tag: 'Run';
      readonly file: string;
      readonly sql: string;
      readonly parameters: readonly SQLiteValue[];
    }
  | {
      readonly _tag: 'All';
      readonly file: string;
      readonly sql: string;
      readonly parameters: readonly SQLiteValue[];
    }
  | {
      readonly _tag: 'Transaction';
      readonly file: string;
      readonly statements: readonly SQLiteStatement[];
    }
  | { readonly _tag: 'Files' }
  | { readonly _tag: 'Bytes'; readonly file: string }
  | { readonly _tag: 'Remove'; readonly file: string };

/** A failure, as it crosses to the page: `index` for a statement that changed the wrong number of rows. */
export interface Failure {
  readonly name: string;
  readonly message: string;
  readonly index?: number;
}

export type Reply =
  | { readonly _tag: 'Done'; readonly value: Value }
  | { readonly _tag: 'Failed'; readonly failure: Failure };

export type Value =
  | null
  | number
  | { readonly changes: number }
  | readonly SQLiteRow[]
  | readonly string[];

/** Between the page and its worker. */
export type ToWorker = { readonly n: number; readonly op: Op };

export type FromWorker =
  | { readonly _tag: 'Ready' }
  | { readonly _tag: 'Unavailable'; readonly failure: Failure }
  | { readonly _tag: 'Answer'; readonly n: number; readonly reply: Reply };

/** Between the pages of one origin, on the pool's BroadcastChannel. */
export type Wire =
  | { readonly _tag: 'Leading'; readonly page: string }
  | {
      readonly _tag: 'Ask';
      readonly page: string;
      readonly n: number;
      readonly op: Op;
    }
  | {
      readonly _tag: 'Answer';
      readonly page: string;
      readonly n: number;
      readonly reply: Reply;
    };
