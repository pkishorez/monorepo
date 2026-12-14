import { Context, Data, type Effect } from 'effect';
import type { Block } from '../../../../actions.ts';

export class PageAway extends Data.TaggedError('PageAway')<{
  readonly why: string;
}> {}

export class Pages extends Context.Service<
  Pages,
  {
    readonly read: (url: string) => Effect.Effect<Page, PageAway>;
    readonly picture: (url: string) => Effect.Effect<Picture, PageAway>;
  }
>()('Library/server/Pages') {}

export interface Page {
  readonly title: string | null;
  readonly about: string | null;
  readonly picture: string | null;
  readonly framed: boolean;
  readonly blocks: ReadonlyArray<Block>;
  readonly why: string | null;
}

export interface Picture {
  readonly bytes: Uint8Array;
  readonly type: string;
}
