import { Context, type Effect } from 'effect';
import type { Browser } from '../../plugin.ts';
import type { EdgeFailed } from '../failed.ts';

export const TOOLS = ['ffmpeg', 'ffprobe', 'yt-dlp', 'claude'] as const;
export type Tool = (typeof TOOLS)[number];

export interface CookiesFound {
  readonly configured: boolean;
  readonly file: string | null;
}

export class Machine extends Context.Service<
  Machine,
  {
    readonly has: (tool: Tool) => Effect.Effect<boolean>;
    readonly cookies: Effect.Effect<CookiesFound>;
    readonly browsers: Effect.Effect<ReadonlyArray<Browser>>;
    readonly useBrowserCookies: (
      browser: Browser,
    ) => Effect.Effect<string, EdgeFailed>;
  }
>()('Video/server/Machine') {}
