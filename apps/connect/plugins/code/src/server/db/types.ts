import type { Image } from '@kestack/ai-toolkit/projection';
import type { Harness } from '../../contract/index.ts';
import type { Writer } from './raw-record.ts';

export interface Target {
  readonly session: string;
  readonly harness: Harness;
  readonly native: string | null;
}

export interface Segment {
  readonly target: Target;
  readonly upTo: string | null;
}

export interface Point {
  readonly native: string;
  readonly at: string | null;
}

export interface Appended {
  readonly writer: Writer;
  readonly record: unknown;
  readonly at: number;
}

export interface AttachedFile {
  readonly name: string;
  readonly type: string;
  readonly path: string;
}

export type OwnRecord =
  | {
      readonly type: 'prompt';
      readonly text: string;
      readonly images: ReadonlyArray<Image>;
      readonly files?: ReadonlyArray<AttachedFile>;
      readonly resumed?: true;
    }
  | { readonly type: 'error'; readonly message: string }
  | { readonly type: 'notice'; readonly text: string }
  | {
      readonly type: 'aside';
      readonly question: string;
      readonly answer: string;
      readonly error?: string;
    }
  | { readonly type: 'interrupted' };
