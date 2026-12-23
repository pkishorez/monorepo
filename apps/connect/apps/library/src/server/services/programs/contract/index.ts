import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type {
  Tool,
  ToolSeen,
  ToolState,
} from '../../../rpc/library/contract/index.ts';

export class ToolGone extends Data.TaggedError('ToolGone')<{
  readonly tool: Tool;
  readonly state: 'Missing' | 'SignedOut';
}> {}

export class Programs extends Context.Service<
  Programs,
  {
    readonly check: (tool: Tool) => Effect.Effect<ToolFound>;
    readonly fix: (tool: Tool, state: ToolState) => ToolSeen['fix'];
    readonly env: Effect.Effect<Readonly<Record<string, string | undefined>>>;
    readonly run: <R = never>(
      program: Program,
      heard?: Heard<R>,
    ) => Effect.Effect<Ended, ToolGone, R>;
    readonly pipe: (
      from: Program,
      to: Program,
      change: {
        readonly chunk: (bytes: Buffer) => Buffer;
        readonly end: () => Buffer;
      },
    ) => Effect.Effect<{ readonly from: Ended; readonly to: Ended }, ToolGone>;
  }
>()('Library/server/Programs') {}

export type ToolFound = Exclude<ToolState, 'Checking'>;

export interface Program {
  readonly command: 'yt-dlp' | 'ffmpeg' | 'ffprobe';
  readonly args: ReadonlyArray<string>;
}

export interface Heard<R = never> {
  readonly line?: (text: string) => Effect.Effect<void, never, R>;
  readonly chunk?: (bytes: Buffer) => Effect.Effect<void, never, R>;
}

export interface Ended {
  readonly code: number;
  readonly errors: ReadonlyArray<string>;
}
