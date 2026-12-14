import { Context, type Effect } from 'effect';

export class Setup extends Context.Service<
  Setup,
  {
    readonly missing: Effect.Effect<ReadonlyArray<Tool>>;
    readonly install: (missing: ReadonlyArray<Tool>) => string;
  }
>()('Library/server/Setup') {}

export type Tool = 'yt-dlp' | 'ffmpeg';
