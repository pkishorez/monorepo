import { createServer } from 'node:http';
import type { AddressInfo } from 'node:net';
import { Effect, Layer, Schema, SubscriptionRef } from 'effect';
import { Fake } from '@kestack/kabuki/fake';
import { Door, type Gate } from '../contract/index.js';

export const DoorState = Schema.Struct({ opened: Schema.Finite });

const answer = (gate: Gate, body: string) =>
  Effect.gen(function* () {
    const message = JSON.parse(body) as {
      readonly id?: unknown;
      readonly method?: string;
      readonly params?: {
        readonly name?: string;
        readonly arguments?: Record<string, unknown>;
      };
    };
    const value =
      message.method === 'tools/list'
        ? { tools: yield* gate.tools }
        : message.method === 'tools/call'
          ? yield* gate.call(
              message.params?.name ?? '',
              message.params?.arguments ?? {},
            )
          : {};
    return JSON.stringify({ jsonrpc: '2.0', id: message.id, result: value });
  });

const serve = (gate: Gate) =>
  Effect.acquireRelease(
    Effect.promise(
      () =>
        new Promise<ReturnType<typeof createServer>>((resolve) => {
          const made = createServer((request, response) => {
            let body = '';
            request.on('data', (chunk: Buffer) => {
              body += chunk.toString('utf8');
            });
            request.on('end', () => {
              Effect.runPromise(answer(gate, body)).then(
                (text) =>
                  response
                    .writeHead(200, { 'content-type': 'application/json' })
                    .end(text),
                () => response.writeHead(500).end(),
              );
            });
          });
          made.listen(0, '127.0.0.1', () => resolve(made));
        }),
    ),
    (made) =>
      Effect.promise(
        () =>
          new Promise<void>((resolve) => {
            made.closeAllConnections();
            made.close(() => resolve());
          }),
      ),
  );

export const door = Fake.make({
  name: 'door',
  state: DoorState,
  initial: { opened: 0 },
  controls: {},
  layer: (state) =>
    Layer.succeed(
      Door,
      Door.of({
        open: (gate) =>
          Effect.gen(function* () {
            const made = yield* serve(gate);
            yield* SubscriptionRef.update(state, (now) => ({
              opened: now.opened + 1,
            }));
            const { port } = made.address() as AddressInfo;
            return {
              url: `http://127.0.0.1:${port}/mcp`,
              headers: { authorization: 'Bearer fake' },
            };
          }),
      }),
    ),
});
