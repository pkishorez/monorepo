import { Effect, Fiber, Stream, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Directory } from '@kestack/connect/plugin';
import {
  computerOf,
  DIRECTORY,
  hostOf,
  pluginOf,
} from '../../../tests/world.js';
import { Mcps } from '../contract/index.js';
import { mcpsLive } from '../real/index.js';

const over = <A, E>(
  directory: Stream.Stream<Directory>,
  effect: Effect.Effect<A, E, Mcps>,
) =>
  Effect.runPromise(
    effect.pipe(
      Effect.provide(mcpsLive),
      Effect.provide(hostOf(directory)),
      Effect.scoped,
    ) as Effect.Effect<A, E>,
  );

const firstList = Effect.flatMap(Mcps, (mcps) =>
  Effect.map(Stream.runCollect(Stream.take(mcps.list, 1)), ([list]) => list!),
);

describe('Mcps', () => {
  it('lists every Plugin MCP on every Computer but the bot, saying why one cannot be used', () =>
    over(
      Stream.make({
        computers: [
          ...DIRECTORY.computers,
          computerOf({
            id: 'cy',
            name: 'Cy-Laptop',
            isSelf: false,
            reachable: false,
            plugins: [pluginOf()],
          }),
          computerOf({
            id: 'di',
            name: 'Di-Desk',
            isSelf: false,
            plugins: [
              pluginOf({ status: null }),
              pluginOf({
                name: 'files',
                status: { state: 'Failed', detail: 'no disk' },
              }),
              pluginOf({ name: 'shell', mcpUrl: null }),
              pluginOf({ name: 'clock', mcp: false }),
            ],
          }),
        ],
      }),
      Effect.gen(function* () {
        const list = yield* firstList;
        expect(
          list.map(({ computerName, plugin, available, why }) => ({
            computerName,
            plugin,
            available,
            why,
          })),
        ).toEqual([
          {
            computerName: 'Ada-MacBook',
            plugin: 'todos',
            available: true,
            why: null,
          },
          {
            computerName: "Bob's Mini",
            plugin: 'todos',
            available: true,
            why: null,
          },
          {
            computerName: "Bob's Mini",
            plugin: 'notes',
            available: false,
            why: 'notes is starting',
          },
          {
            computerName: 'Cy-Laptop',
            plugin: 'todos',
            available: false,
            why: 'Cy-Laptop is offline',
          },
          {
            computerName: 'Di-Desk',
            plugin: 'todos',
            available: false,
            why: 'todos has not started',
          },
          {
            computerName: 'Di-Desk',
            plugin: 'files',
            available: false,
            why: 'files failed to start',
          },
          {
            computerName: 'Di-Desk',
            plugin: 'shell',
            available: false,
            why: 'shell cannot be reached',
          },
        ]);
        expect(list[0]).toMatchObject({
          computer: 'ada',
          about: 'A short list of to-dos.',
        });
      }),
    ));

  it('lists again when the Directory changes, and not when it stays the same', () =>
    Effect.runPromise(
      Effect.gen(function* () {
        const directory = yield* SubscriptionRef.make(DIRECTORY);
        yield* Effect.gen(function* () {
          const mcps = yield* Mcps;
          const seen = yield* Effect.forkChild(
            Stream.runCollect(Stream.take(mcps.list, 2)),
          );
          yield* Effect.sleep('10 millis');
          yield* SubscriptionRef.set(directory, { ...DIRECTORY });
          yield* SubscriptionRef.set(directory, {
            computers: [
              computerOf({ reachable: false }),
              ...DIRECTORY.computers.slice(1),
            ],
          });
          const lists = yield* Fiber.join(seen);
          expect(lists.map((list) => list[0]!.why)).toEqual([
            null,
            'Ada-MacBook is offline',
          ]);
        }).pipe(
          Effect.provide(mcpsLive),
          Effect.provide(hostOf(SubscriptionRef.changes(directory))),
        );
      }).pipe(Effect.scoped),
    ));

  it('reaches the picked MCPs that can be used now, and names the others with why', () =>
    over(
      Stream.concat(Stream.make(DIRECTORY), Stream.never),
      Effect.gen(function* () {
        const mcps = yield* Mcps;
        expect(mcps.computer).toBe('Ada-MacBook');
        const reached = yield* mcps.reach([
          { computer: 'bob', plugin: 'todos' },
          { computer: 'bob', plugin: 'notes' },
          { computer: 'bob', plugin: 'files' },
          { computer: 'gone', plugin: 'todos' },
        ]);
        expect(reached).toEqual({
          mcps: [
            {
              computer: 'bob',
              computerName: "Bob's Mini",
              plugin: 'todos',
              about: 'A short list of to-dos.',
              url: 'https://bob.example/plugins/todos/mcp',
              key: 'key-of-bob',
            },
          ],
          unavailable: [
            {
              computerName: "Bob's Mini",
              plugin: 'notes',
              why: 'notes is starting',
            },
            {
              computerName: "Bob's Mini",
              plugin: 'files',
              why: "files is no longer on Bob's Mini",
            },
            {
              computerName: 'a Computer no longer in Connect',
              plugin: 'todos',
              why: 'that Computer is no longer in Connect',
            },
          ],
        });
      }),
    ));

  it('waits for the first Directory before it reaches the picks', () =>
    over(
      Stream.concat(
        Stream.fromEffect(Effect.as(Effect.sleep('20 millis'), DIRECTORY)),
        Stream.never,
      ),
      Effect.gen(function* () {
        const mcps = yield* Mcps;
        const reached = yield* mcps.reach([
          { computer: 'bob', plugin: 'todos' },
        ]);
        expect(reached.mcps.map(({ plugin }) => plugin)).toEqual(['todos']);
      }),
    ));
});
