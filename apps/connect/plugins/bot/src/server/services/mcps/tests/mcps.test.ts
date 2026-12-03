import { Effect, Fiber, Stream, SubscriptionRef } from 'effect';
import { describe, expect, it } from 'vitest';
import type { Directory } from '@kestack/connect-plugin';
import {
  computerOf,
  DIRECTORY,
  forever,
  instanceOf,
} from '../../../tests/world.ts';
import type { McpsService as Mcps } from '../contract/index.ts';
import { followMcps } from '../real/index.ts';

const over = <A, E>(
  directory: Stream.Stream<Directory>,
  test: (mcps: Mcps) => Effect.Effect<A, E>,
) =>
  Effect.runPromise(
    followMcps(directory, 'bot').pipe(Effect.flatMap(test), Effect.scoped),
  );

const firstList = (mcps: Mcps) =>
  Effect.map(Stream.runCollect(Stream.take(mcps.list, 1)), ([list]) => list!);

describe('the MCPs a Chat may use', () => {
  it('lists every Instance with an MCP on every Computer but the bot, saying why one cannot be used', () =>
    over(
      Stream.make({
        computers: [
          ...DIRECTORY.computers,
          computerOf({
            id: 'cy',
            name: 'Cy-Laptop',
            isSelf: false,
            reachable: false,
            instances: [instanceOf()],
          }),
          computerOf({
            id: 'di',
            name: 'Di-Desk',
            isSelf: false,
            instances: [
              instanceOf({ status: null }),
              instanceOf({
                plugin: 'files',
                status: { _tag: 'Failed', why: 'no disk' },
              }),
              instanceOf({ plugin: 'shell', mcpUrl: null }),
              instanceOf({ plugin: 'clock', mcp: false }),
              instanceOf({ plugin: 'mail', status: { _tag: 'Stopped' } }),
              instanceOf({ plugin: 'maps', status: { _tag: 'Preparing' } }),
            ],
          }),
        ],
      }),
      (mcps) =>
        Effect.gen(function* () {
          const list = yield* firstList(mcps);
          expect(
            list.map(({ computerName, plugin, instance, available, why }) => ({
              computerName,
              plugin,
              instance,
              available,
              why,
            })),
          ).toEqual([
            {
              computerName: 'Ada-MacBook',
              plugin: 'todos',
              instance: 'default',
              available: true,
              why: null,
            },
            {
              computerName: "Bob's Mini",
              plugin: 'todos',
              instance: 'default',
              available: true,
              why: null,
            },
            {
              computerName: "Bob's Mini",
              plugin: 'todos',
              instance: 'work',
              available: true,
              why: null,
            },
            {
              computerName: "Bob's Mini",
              plugin: 'notes',
              instance: 'default',
              available: false,
              why: 'notes is starting',
            },
            {
              computerName: 'Cy-Laptop',
              plugin: 'todos',
              instance: 'default',
              available: false,
              why: 'Cy-Laptop is offline',
            },
            {
              computerName: 'Di-Desk',
              plugin: 'todos',
              instance: 'default',
              available: false,
              why: 'todos has not started',
            },
            {
              computerName: 'Di-Desk',
              plugin: 'files',
              instance: 'default',
              available: false,
              why: 'files failed to start',
            },
            {
              computerName: 'Di-Desk',
              plugin: 'shell',
              instance: 'default',
              available: false,
              why: 'shell cannot be reached',
            },
            {
              computerName: 'Di-Desk',
              plugin: 'mail',
              instance: 'default',
              available: false,
              why: 'mail is stopped',
            },
            {
              computerName: 'Di-Desk',
              plugin: 'maps',
              instance: 'default',
              available: false,
              why: 'maps is preparing',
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
        const mcps = yield* followMcps(
          SubscriptionRef.changes(directory),
          'bot',
        );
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
      }).pipe(Effect.scoped),
    ));

  it('reaches the picked Instances that can be used now, and names the others with why', () =>
    over(forever(), (mcps) =>
      Effect.gen(function* () {
        const reached = yield* mcps.reach([
          { computer: 'bob', plugin: 'todos', instance: 'work' },
          { computer: 'bob', plugin: 'notes', instance: 'default' },
          { computer: 'bob', plugin: 'files', instance: 'default' },
          { computer: 'gone', plugin: 'todos', instance: 'default' },
        ]);
        expect(reached).toEqual({
          computer: 'Ada-MacBook',
          mcps: [
            {
              computer: 'bob',
              computerName: "Bob's Mini",
              plugin: 'todos',
              instance: 'work',
              about: 'A short list of to-dos.',
              url: 'https://bob.example/plugins/todos/work/mcp',
              key: 'key-of-bob',
            },
          ],
          unavailable: [
            {
              computerName: "Bob's Mini",
              plugin: 'notes',
              instance: 'default',
              why: 'notes is starting',
            },
            {
              computerName: "Bob's Mini",
              plugin: 'files',
              instance: 'default',
              why: "files is no longer on Bob's Mini",
            },
            {
              computerName: 'a Computer no longer in Connect',
              plugin: 'todos',
              instance: 'default',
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
      (mcps) =>
        Effect.gen(function* () {
          const reached = yield* mcps.reach([
            { computer: 'bob', plugin: 'todos', instance: 'default' },
          ]);
          expect(reached.mcps.map(({ plugin }) => plugin)).toEqual(['todos']);
        }),
    ));
});
