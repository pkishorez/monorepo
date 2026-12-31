import { Context, Data } from 'effect';
import type { Effect } from 'effect';

export class FilmFailed extends Data.TaggedError('FilmFailed')<{
  readonly message: string;
}> {}

export class Films extends Context.Service<Films, FilmsCalls>()(
  'Workbench/server/Films',
) {}

export interface FilmsCalls {
  readonly film: (asked: FilmAsked) => Effect.Effect<Film, FilmFailed>;
}

export type FilmSize = 'phone' | 'desktop';

export interface FilmAsked {
  readonly address: string;
  readonly file: string;
  readonly flow: string | null;
  readonly story: ReadonlyArray<string> | null;
  readonly size: FilmSize;
  readonly hasSound: boolean;
}

export interface Film {
  readonly file: string;
  readonly seconds: number;
  readonly problem: string | null;
}
