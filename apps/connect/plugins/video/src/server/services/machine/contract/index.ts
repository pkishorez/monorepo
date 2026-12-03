import { Context, type Effect } from 'effect';
import type { Browser } from '../../../../plugin.ts';
import type { EdgeFailed } from '../../programs/contract/index.ts';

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

export type Tool = 'ffmpeg' | 'ffprobe' | 'yt-dlp' | 'claude';

export interface CookiesFound {
  readonly configured: boolean;
  readonly file: string | null;
}
