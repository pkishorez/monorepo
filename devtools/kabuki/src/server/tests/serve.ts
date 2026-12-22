import { createServer, request } from 'node:http';
import { createServer as createNetServer } from 'node:net';
import type { AddressInfo } from 'node:net';
import { Context, Deferred, Effect, Exit, Layer, Option, Stream } from 'effect';
import type { Scope } from 'effect';
import { McpProtocol, McpServer } from 'effect/ai';
import { HttpRouter } from 'effect/http';
import { NodeHttpServer } from '@effect/platform-node';
import type { AppRuntime } from '@kestack/kabuki/app/types';
import {
  KabukiSession,
  kabukiRoutes,
  kabukiSessionsLayer,
} from '../../devtools.ts';
import type {
  KabukiRoutesOptions,
  KabukiSessionsClient,
  Link,
} from '../../devtools.ts';
import { linkCalls } from '../../actor-tab/index.ts';
import type { KabukiLink } from '../../actor-tab/index.ts';
import { inPage } from '../../services/kabuki-session/real/index.ts';
import { PROTOCOL } from '../rpc/contract/index.ts';

export const OWN = 'http://127.0.0.1:14400';

export const run = <A, E>(effect: Effect.Effect<A, E, Scope.Scope>) =>
  Effect.runPromise(Effect.scoped(effect));

export const freePort = () =>
  new Promise<number>((resolve) => {
    const server = createNetServer();
    server.listen(0, '127.0.0.1', () => {
      const { port } = server.address() as AddressInfo;
      server.close(() => resolve(port));
    });
  });

export const devtools = (
  port: number,
  options: Omit<KabukiRoutesOptions, 'origins'> = {},
) =>
  Layer.build(
    HttpRouter.serve(
      kabukiRoutes({ origins: [OWN], ...options }).pipe(
        Layer.provide(kabukiSessionsLayer),
        Layer.provide(
          McpServer.layerHttp({
            name: 'devtools',
            version: '0.0.0',
            path: '/mcp',
            protocols: [McpProtocol.v2025_06_18],
          }),
        ),
      ),
      {
        disableLogger: true,
        disableListenLog: true,
      },
    ).pipe(
      Layer.provide(
        NodeHttpServer.layer(createServer, {
          host: '127.0.0.1',
          port,
          disablePreemptiveShutdown: true,
        }),
      ),
    ),
  );

export const get = (
  port: number,
  path: string,
  headers: Record<string, string>,
) =>
  Effect.promise(
    () =>
      new Promise<{ status: number; body: string }>((resolve, reject) => {
        const sent = request(
          { host: '127.0.0.1', port, path, headers },
          (response) => {
            let body = '';
            response.on('data', (chunk) => (body += chunk));
            response.on('end', () =>
              resolve({ status: response.statusCode ?? 0, body }),
            );
          },
        );
        sent.on('error', reject);
        sent.end();
      }),
  );

export const namesOnceThere = (sessions: KabukiSessionsClient, count: number) =>
  sessions.watch().pipe(
    Stream.map((list) =>
      list
        .filter(({ status }) => status === 'Connected')
        .map(({ name }) => name),
    ),
    Stream.filter((names) => names.length === count),
    Stream.runHead,
    Effect.map(Option.getOrUndefined),
  );

export const firstWhere = <A, E>(
  stream: Stream.Stream<A, E>,
  test: (a: A) => boolean,
) =>
  stream.pipe(
    Stream.filter(test),
    Stream.runHead,
    Effect.map(Option.getOrThrow<A>),
  );

export const linkedAs = (linked: KabukiLink, status: Link['status']) =>
  firstWhere(linkCalls(linked).link(), (link) => link.status === status);

export const inPageOf = (app: AppRuntime, link?: KabukiLink) =>
  Effect.map(
    Layer.build(inPage(app, undefined, link && linkCalls(link))),
    Context.get(KabukiSession),
  );

export const silentPage = (port: number, name: string) =>
  Effect.gen(function* () {
    const closed = yield* Deferred.make<void>();
    yield* Effect.acquireRelease(
      Effect.sync(() => {
        const socket = new globalThis.WebSocket(
          `ws://127.0.0.1:${port}/kabuki/connect?name=${name}&app=Diary&protocol=${PROTOCOL}`,
        );
        socket.addEventListener('close', () =>
          Deferred.doneUnsafe(closed, Exit.void),
        );
        return socket;
      }),
      (socket) => Effect.sync(() => socket.close()),
    );
    return { closed: Deferred.await(closed) };
  });
