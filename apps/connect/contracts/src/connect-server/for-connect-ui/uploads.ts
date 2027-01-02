import { Schema } from 'effect';
import { Rpc, RpcGroup } from 'effect/rpc';
import { ChatFile, FileId } from './chat-file.ts';
import { Refused } from './refused.ts';

export const UPLOADS_PATH = '/rpc/for-connect-ui/uploads';

export const PART_BYTES = 1024 ** 2;

export const LARGEST_FILE = 2 * 1024 ** 3;

const OneFile = { fileId: FileId };

const Arrived = { arrived: Schema.Finite };

export class NotNext extends Schema.TaggedError<NotNext>()(
  'NotNext',
  Arrived,
) {}

export const UploadsCalls = RpcGroup.make(
  Rpc.make('Open', {
    payload: ChatFile.fields,
    success: Schema.Struct(Arrived),
    error: Refused,
  }),
  Rpc.make('Part', {
    payload: { ...OneFile, at: Schema.Finite, data: Schema.Uint8Array },
    success: Schema.Struct(Arrived),
    error: Schema.Union([Refused, NotNext]),
  }),
  Rpc.make('Remove', { payload: OneFile, error: Refused }),
).prefix('Uploads.');
