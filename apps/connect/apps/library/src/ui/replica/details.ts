import { Effect, Schema, Stream } from 'effect';
import { FetchHttpClient } from 'effect/http';
import { Files } from '@kestack/connect-sdk/ui';
import { Replica, Sync } from '@kestack/replica-toolkit';
import {
  Notes,
  Refused,
  ToolSeen,
} from '../../server/rpc/library/contract/index.ts';
import { gate, group, libraryServer, VideoList } from './videos.ts';

const encodeBase64 = Schema.encodeSync(Schema.Uint8ArrayFromBase64);

export const VideoNotes = Replica.single('notes', {
  group,
  gate,
  args: Schema.Struct({ videoId: Schema.String }),
  schema: Schema.Struct({ ...Notes.fields, version: Schema.Finite }),
  error: Refused,
  staleTime: 'Infinity',
  fetch: ({ computerId, videoId }) =>
    Effect.gen(function* () {
      const read = yield* VideoList.effect.snapshot({ computerId });
      const rows = read._tag === 'Pending' ? [] : (read.value ?? []);
      const version = rows.find((row) => row.videoId === videoId)?.notes ?? 0;
      const notes = yield* libraryServer.ask(computerId, (server) =>
        server.Notes({ videoId }),
      );
      return { ...notes, version };
    }),
});

export const Picture = Replica.single('pictures', {
  group,
  gate,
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

export const ToolsOn = Replica.single('tools', {
  group,
  schema: Schema.Struct({ tools: Schema.Array(ToolSeen) }),
  persist: false,
  sync: ({ computerId }) =>
    Sync.snapshot({
      subscribe: () =>
        Stream.map(
          libraryServer.follow(computerId, (server) => server.Tools()),
          (tools) => [{ tools }],
        ),
    }),
});
