import { Effect, Schema } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { Files, onComputer } from '@kestack/connect-sdk/ui';
import { Replica } from '@kestack/replica-toolkit';
import { Refused } from '../../server/rpc/library/contract/index.ts';
import { app } from './videos.ts';

const encodeBase64 = Schema.encodeSync(Schema.Uint8ArrayFromBase64);

export const VideoNotes = app.single('Notes', { staleTime: 'Infinity' });

export const ToolsOn = app.single('Tools', { persist: false });

export const Picture = Replica.single('pictures', {
  ...onComputer,
  args: Schema.Struct({ path: Schema.String }),
  schema: Schema.Struct({ src: Schema.String }),
  error: Refused,
  staleTime: 'Infinity',
  fetch: ({ computerId, path }) =>
    Effect.scoped(
      Effect.gen(function* () {
        const { open } = yield* Files;
        const fetch = yield* FetchHttpClient.Fetch;
        const url = yield* open({ computerId, path });
        const bytes = yield* Effect.tryPromise({
          try: async () => {
            const answer = await fetch(url);
            if (!answer.ok) throw new Error(`${answer.status}`);
            return new Uint8Array(await answer.arrayBuffer());
          },
          catch: () => new Refused({ why: 'The picture could not be read' }),
        });
        return { src: `data:image/jpeg;base64,${encodeBase64(bytes)}` };
      }),
    ),
});
