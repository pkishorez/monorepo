import type { Effect } from 'effect';
import type { ShareError } from './error.ts';

/** What to share: any of a title, words and a link. */
export interface Content {
  readonly title?: string;
  readonly text?: string;
  readonly url?: string;
}

/** The system's share sheet: the person picks an app to share with. */
export interface ShareSheet {
  readonly _tag: 'ShareSheet';
  readonly via: 'iOS' | 'Android' | 'WebShare' | 'macOS';
  /** Fails with `Cancelled` when the person closes the sheet. */
  readonly share: (content: Content) => Effect.Effect<void, ShareError>;
}

/**
 * No share sheet here (Firefox, Chrome on Linux, the desktop app on
 * Windows and Linux): copy the link, or the words, to paste elsewhere.
 */
export interface CopyOnly {
  readonly _tag: 'CopyOnly';
  readonly copy: (content: Content) => Effect.Effect<void, ShareError>;
}

/** What sharing can do where the page runs. */
export type ShareSupport = ShareSheet | CopyOnly;
