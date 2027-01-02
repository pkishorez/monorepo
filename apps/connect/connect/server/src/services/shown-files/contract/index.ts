import { Context } from 'effect';
import type { Effect, Stream } from 'effect';
import type { ChatLink } from '@kestack/connect-contracts/connect-server/for-connect-ui';
import type { DiskFailed, Range } from '../../disk/contract/index.ts';

export class ShownFiles extends Context.Service<
  ShownFiles,
  {
    readonly links: (
      chatId: string,
      of: ReadonlyArray<string>,
    ) => Effect.Effect<ReadonlyArray<ChatLink | null>>;
    readonly open: (token: string) => Effect.Effect<ShownFile | null>;
  }
>()('Server/service/ShownFiles') {}

export interface ShownFile {
  readonly name: string;
  readonly mediaType: string;
  readonly isInline: boolean;
  readonly bytes: number;
  readonly tag: string;
  readonly read: (
    range: Range,
  ) => Stream.Stream<Uint8Array<ArrayBuffer>, DiskFailed>;
}

export type { ChatLink, Range };
