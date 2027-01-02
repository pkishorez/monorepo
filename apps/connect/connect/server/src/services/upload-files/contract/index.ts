import { Context, Data } from 'effect';
import type { Effect } from 'effect';
import type { Image } from '@kestack/ai-toolkit/agent';
import type { ChatFile } from '@kestack/connect-contracts/connect-server/for-connect-ui';

export const FILES_IN_PROMPT =
  'Files I added to this message, on this computer:';

export class NotTaken extends Data.TaggedError('NotTaken')<{
  readonly message: string;
}> {}

export class PartNotNext extends Data.TaggedError('PartNotNext')<{
  readonly arrived: number;
}> {}

type Done = Effect.Effect<void, NotTaken>;

type Files = ReadonlyArray<ChatFile>;

export class UploadFiles extends Context.Service<
  UploadFiles,
  {
    readonly open: (file: ChatFile) => Effect.Effect<number, NotTaken>;
    readonly add: (part: Part) => Effect.Effect<number, NotTaken | PartNotNext>;
    readonly remove: (fileId: string) => Done;
    readonly moveToChat: (chatId: string, files: Files) => Done;
    readonly inChat: (
      chatId: string,
      fileId: string,
    ) => Effect.Effect<FileInChat | null>;
    readonly forAgent: (
      chatId: string,
      said: { readonly text: string; readonly files: Files },
    ) => Effect.Effect<ForAgent>;
    readonly forgetChat: (chatId: string) => Done;
    readonly forgetLeftOvers: (chatIds: ReadonlyArray<string>) => Done;
  }
>()('Server/service/UploadFiles') {}

export interface Part {
  readonly fileId: string;
  readonly at: number;
  readonly data: Uint8Array;
}

export interface FileInChat extends ChatFile {
  readonly path: string;
}

export interface ForAgent {
  readonly prompt: string;
  readonly images: ReadonlyArray<Image>;
}

export type { ChatFile };
