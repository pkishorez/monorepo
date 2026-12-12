import type { Tagged } from '../actor/index.ts';
import type { Address } from './instance/address/index.ts';

/**
 * Who Sent a Message, or set a value: the Instance, and what in it did: its
 * View, a Command by its name, a Worker by its name and key, what it Provides,
 * or a data entry's read by its name.
 *
 * Only a Capability's function Sends from another Instance than the one it is
 * for, and an Emit comes from the Child that Emitted it. A Message from outside
 * the tree, by a test, a tool or the server the app runs on, comes from no
 * Instance, named by whoever Sent it.
 */
export type From =
  | { readonly kind: 'view'; readonly instance: Address }
  | {
      readonly kind: 'command';
      readonly instance: Address;
      readonly name: string;
    }
  | {
      readonly kind: 'worker';
      readonly instance: Address;
      readonly name: string;
      /** The key an `each` Worker runs for. */
      readonly key?: string;
    }
  | { readonly kind: 'provides'; readonly instance: Address }
  | {
      readonly kind: 'data';
      readonly instance: Address;
      /** The data entry whose read it is. */
      readonly name: string;
    }
  | {
      readonly kind: 'operation';
      readonly instance: Address;
      /** The Operation that Sent it, as code outside the tree asked it. */
      readonly name: string;
    }
  | {
      readonly kind: 'emit';
      /** The Child that Emitted it. */
      readonly instance: Address;
      /** The tag of what it Emitted. */
      readonly name: string;
    }
  | {
      readonly kind: 'outside';
      /** Who Sent it, as code reaching the app from outside named itself. */
      readonly name?: string;
    };

/** One Message as it is played: who it is for, who Sent it, and its Time. */
export interface MessageEntry {
  readonly to: Address;
  readonly message: Tagged;
  readonly from: From;
  /** The app's Time when it was Sent, in milliseconds. */
  readonly at: number;
}

/**
 * One value a data entry's read set, as it is played, a Data entry: who it is
 * for, the entry's name, the key it was read for and the value, who set it, and
 * its Time.
 *
 * Playing it keeps the value and the key, and runs no Update.
 */
export interface DataSetEntry {
  readonly to: Address;
  readonly data: {
    readonly name: string;
    /** The canonical JSON of the args it was read with; `''` without. */
    readonly key: string;
    readonly value: unknown;
  };
  readonly from: Extract<From, { readonly kind: 'data' }>;
  /** The app's Time when it was set, in milliseconds. */
  readonly at: number;
}

/** One entry as it is played: a Message, or a value a read set. */
export type Entry = MessageEntry | DataSetEntry;
