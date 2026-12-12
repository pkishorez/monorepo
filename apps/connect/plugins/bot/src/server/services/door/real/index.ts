import { randomBytes, timingSafeEqual } from 'node:crypto';
import {
  createServer,
  type IncomingMessage,
  type ServerResponse,
} from 'node:http';
import type { AddressInfo } from 'node:net';
import { Effect, Exit, Layer } from 'effect';
import type { Gate } from '../../harness/contract/index.ts';
import { Door, DoorFailed } from '../contract/index.ts';

const HOST = '127.0.0.1';

const PATH = '/mcp';

const VERSIONS = ['2025-11-25', '2025-06-18', '2025-03-26'];

const BODY_MAX = 1_000_000;

type Json = Readonly<Record<string, unknown>>;

const isObject = (value: unknown): value is Json =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const same = (given: string, secret: string) => {
  const a = Buffer.from(given);
  const b = Buffer.from(secret);
  return a.length === b.length && timingSafeEqual(a, b);
};

const bodyOf = (request: IncomingMessage) =>
  new Promise<string>((resolve, reject) => {
    let size = 0;
    const chunks: Array<Buffer> = [];
    request.on('data', (chunk: Buffer) => {
      size += chunk.length;
      if (size > BODY_MAX) {
        reject(new Error('too large'));
        request.destroy();
        return;
      }
      chunks.push(chunk);
    });
    request.on('end', () => resolve(Buffer.concat(chunks).toString('utf8')));
    request.on('error', reject);
  });

const reply = (response: ServerResponse, status: number, body?: unknown) => {
  if (body === undefined) {
    response.writeHead(status).end();
    return;
  }
  response
    .writeHead(status, { 'content-type': 'application/json' })
    .end(JSON.stringify(body));
};

const result = (id: unknown, value: Json) => ({
  jsonrpc: '2.0',
  id,
  result: value,
});

const failure = (id: unknown, code: number, message: string) => ({
  jsonrpc: '2.0',
  id: id ?? null,
  error: { code, message },
});

export const answerFor = (gate: Gate, message: Json) =>
  Effect.gen(function* () {
    const id = message['id'];
    const params = isObject(message['params']) ? message['params'] : {};
    switch (message['method']) {
      case 'initialize': {
        const asked = params['protocolVersion'];
        return result(id, {
          protocolVersion:
            VERSIONS.find((each) => each === asked) ?? VERSIONS[0],
          capabilities: { tools: { listChanged: false } },
          serverInfo: { name: 'connect-apps', version: '1' },
          instructions:
            'The apps on your Computers this bot may use. A tool is named <app>__<tool> and takes a computer; computers lists the Computers this bot may use.',
        });
      }
      case 'ping':
        return result(id, {});
      case 'tools/list':
        return result(id, { tools: yield* gate.tools });
      case 'tools/call': {
        const name = typeof params['name'] === 'string' ? params['name'] : '';
        const args = isObject(params['arguments']) ? params['arguments'] : {};
        return result(id, (yield* gate.call(name, args)) as unknown as Json);
      }
      default:
        return failure(
          id,
          -32601,
          `${String(message['method'])} is not served here.`,
        );
    }
  });

export const layer = Layer.effect(
  Door,
  Effect.gen(function* () {
    const gates = new Map<string, Gate>();
    const handle = async (
      request: IncomingMessage,
      response: ServerResponse,
    ) => {
      const [kind, given] = (request.headers['authorization'] ?? '').split(' ');
      const gate =
        kind === 'Bearer' && given !== undefined
          ? [...gates].find(([secret]) => same(given, secret))?.[1]
          : undefined;
      if (request.headers['origin'] !== undefined) return reply(response, 403);
      if (gate === undefined) return reply(response, 401);
      if ((request.url ?? '').split('?')[0] !== PATH)
        return reply(response, 404);
      if (request.method !== 'POST') return reply(response, 405);
      let message: unknown;
      try {
        message = JSON.parse(await bodyOf(request));
      } catch {
        return reply(
          response,
          400,
          failure(null, -32700, 'Not a JSON-RPC message.'),
        );
      }
      if (!isObject(message))
        return reply(
          response,
          400,
          failure(null, -32600, 'Batches are not served.'),
        );
      if (message['id'] === undefined) return reply(response, 202);
      const exit = await Effect.runPromiseExit(answerFor(gate, message));
      return Exit.isSuccess(exit)
        ? reply(response, 200, exit.value)
        : reply(
            response,
            200,
            failure(message['id'], -32603, 'The bot could not answer.'),
          );
    };
    const server = yield* Effect.acquireRelease(
      Effect.tryPromise({
        try: () =>
          new Promise<ReturnType<typeof createServer>>((resolve, reject) => {
            const made = createServer((request, response) => {
              handle(request, response).catch(() => reply(response, 500));
            });
            made.once('error', reject);
            made.listen(0, HOST, () => resolve(made));
          }),
        catch: (cause) =>
          new DoorFailed({
            why: `the bot's local door did not open: ${String(cause)}`,
          }),
      }),
      (made) =>
        Effect.promise(
          () => new Promise<void>((resolve) => made.close(() => resolve())),
        ),
    ).pipe(Effect.orDie);
    const { port } = server.address() as AddressInfo;
    return Door.of({
      open: (gate) =>
        Effect.acquireRelease(
          Effect.sync(() => {
            const secret = randomBytes(32).toString('hex');
            gates.set(secret, gate);
            return secret;
          }),
          (secret) => Effect.sync(() => gates.delete(secret)),
        ).pipe(
          Effect.map((secret) => ({
            url: `http://${HOST}:${port}${PATH}`,
            headers: { authorization: `Bearer ${secret}` },
          })),
        ),
    });
  }),
);
