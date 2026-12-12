import type { Effect } from 'effect';
import type { ShareError } from './error.ts';

export interface Content {
  readonly title?: string;
  readonly text?: string;
  readonly url?: string;
}

export interface ShareSheet {
  readonly _tag: 'ShareSheet';
  readonly via: 'iOS' | 'Android' | 'WebShare' | 'macOS';
  readonly share: (content: Content) => Effect.Effect<void, ShareError>;
}

export interface CopyOnly {
  readonly _tag: 'CopyOnly';
  readonly copy: (content: Content) => Effect.Effect<void, ShareError>;
}

export type ShareSupport = ShareSheet | CopyOnly;
