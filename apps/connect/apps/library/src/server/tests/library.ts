import { cpSync, mkdtempSync } from 'node:fs';
import { createServer } from 'node:http';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { NodeHttpServer, NodeServices } from '@effect/platform-node';
import { Context, Effect, Layer, Schema, Stream } from 'effect';
import type { Scope } from 'effect';
import { HttpRouter, HttpServer } from 'effect/http';
import { RpcClient } from 'effect/rpc';
import { APP_PATH } from '@kestack/connect-sdk/contract';
import { AppData } from '@kestack/connect-sdk/server';
import { FakeWorld } from '@kestack/kabuki/fake';
import { client, route } from '@kestack/rpc-toolkit/rpc/websocket';
import { defaultBroadcaster } from '@kestack/std-toolkit/core';
import { SQLite } from '@kestack/std-toolkit/db/sqlite';
import { makeNodeSQLite } from '@kestack/std-toolkit/db/sqlite/node';
import { libraryTable } from '../db/index.ts';
import { makeLibraryServer } from '../library-server.ts';
import { LibraryContract } from '../rpc/library/contract/index.ts';
import type { Settings, Status, Video } from '../rpc/library/contract/index.ts';
import { programs } from '../services/programs/fake/index.ts';
import { editor } from '../services/steps/services/editor/fake/index.ts';
import { media } from '../services/steps/services/media/fake/index.ts';
import { speech } from '../services/steps/services/speech/fake/index.ts';
import { youtube } from '../services/steps/services/youtube/fake/index.ts';

const KEY = 'the-key';

const Asked = Schema.Struct({ asked: Schema.Array(Schema.String) });

export const ONE = '11111111-1111-4111-8111-111111111111';
export const TWO = '22222222-2222-4222-8222-222222222222';
export const LINK = 'https://youtu.be/jNQXAC9IVRw';
export const OTHER_LINK = 'https://www.youtube.com/watch?v=aqz-KE-bpKQ';
export const EVERYTHING: Settings = { shorten: 'Light', summary: true };

export const newFolder = () => mkdtempSync(join(tmpdir(), 'library-test-'));

export const copyFolder = (folder: string) => {
  const copy = newFolder();
  cpSync(folder, copy, { recursive: true });
  return copy;
};

export const makeWorld = ({
  youtube: video,
  talk,
  hasSound,
}: {
  readonly youtube?: Parameters<typeof youtube>[0];
  readonly talk?: string;
  readonly hasSound?: boolean;
} = {}) => {
  const world = FakeWorld.make([
    programs,
    youtube(video),
    media(hasSound === undefined ? {} : { hasSound }),
    speech(talk),
    editor(),
  ]);
  return {
    layer: world.layer,
    press: world.control,
    asked: (name: 'youtube' | 'media' | 'speech' | 'editor') =>
      world.fakes.pipe(
        Stream.runHead,
        Effect.flatMap(Effect.fromOption),
        Effect.orDie,
        Effect.flatMap((fakes) =>
          Schema.decodeUnknownEffect(Asked)(
            fakes.find((fake) => fake.name === name)?.value,
          ),
        ),
        Effect.map(({ asked }) => asked),
        Effect.orDie,
      ),
  };
};

export const tableIn = (folder: string) =>
  SQLite.bind(libraryTable, {
    database: makeNodeSQLite({ path: join(folder, 'app.sqlite') }),
    mode: 'persistent',
  });

export const openLibrary = (
  folder: string,
  outside: Parameters<typeof makeLibraryServer>[0],
) =>
  Effect.gen(function* () {
    const { handlers } = makeLibraryServer(outside);
    const table = tableIn(folder);
    yield* table.setup;
    const served = yield* Layer.build(
      HttpRouter.serve(
        route(LibraryContract, handlers, { path: APP_PATH, key: KEY }),
        { disableLogger: true, disableListenLog: true },
      ).pipe(
        Layer.provide([
          table.layer,
          defaultBroadcaster,
          NodeServices.layer,
          Layer.succeed(AppData)({ folder }),
        ]),
        Layer.provideMerge(
          NodeHttpServer.layer(createServer, { host: '127.0.0.1', port: 0 }),
        ),
      ),
    );
    const address = HttpServer.formatAddress(
      Context.get(served, HttpServer.HttpServer).address,
    );
    const context = yield* Layer.build(
      client(LibraryContract, {
        url: `${address}${APP_PATH}`,
        key: KEY,
        retryTransientErrors: false,
      }),
    );
    return yield* RpcClient.make(LibraryContract).pipe(
      Effect.provide(Layer.succeedContext(context)),
    );
  });

export type Library = Effect.Success<ReturnType<typeof openLibrary>>;

export const run = <A, E>(
  test: Effect.Effect<A, E, Scope.Scope>,
  within: '10 seconds' | '30 seconds' = '10 seconds',
) => Effect.runPromise(Effect.scoped(test).pipe(Effect.timeout(within)));

export const add = (
  library: Library,
  { videoId = ONE, link = LINK, settings = EVERYTHING } = {},
) =>
  library.AddVideo({
    videoId,
    link,
    addedAt: `2026-12-24T09:00:0${videoId[0]}.000Z`,
    settings,
  });

export const videoWhen = (
  library: Library,
  holds: (video: Video, isDeleted: boolean) => boolean,
  videoId = ONE,
) =>
  library.Videos({ after: null }).pipe(
    Stream.flatMap(Stream.fromIterable),
    Stream.filter(
      ({ value, meta }) => value.videoId === videoId && holds(value, meta._d),
    ),
    Stream.runHead,
    Effect.flatMap(Effect.fromOption),
    Effect.map(({ value }) => value),
  );

export const until = (library: Library, tag: Status['_tag'], videoId = ONE) =>
  videoWhen(library, ({ status }) => status._tag === tag, videoId);
