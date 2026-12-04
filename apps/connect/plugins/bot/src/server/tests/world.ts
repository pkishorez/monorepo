import { Context, Effect, Layer, Stream } from 'effect';
import {
  ConnectServerHost,
  type Directory,
  type DirectoryComputer,
  type DirectoryInstance,
} from '@kestack/connect-plugin';
import { Memory } from '@kestack/std-toolkit/db/memory';

export const instanceOf = (
  over: Partial<DirectoryInstance> = {},
): DirectoryInstance => ({
  plugin: 'todos',
  name: 'default',
  hash: 'a'.repeat(64),
  about: 'A short list of to-dos.',
  mcp: true,
  status: { _tag: 'Ready' },
  rpcUrl: 'https://ada.example/plugins/todos/default/rpc',
  mcpUrl: 'https://ada.example/plugins/todos/default/mcp',
  ...over,
});

export const computerOf = (
  over: Partial<DirectoryComputer> = {},
): DirectoryComputer => ({
  id: 'ada',
  name: 'Ada-MacBook',
  isSelf: true,
  reachable: true,
  lastSeen: 0,
  url: 'https://ada.example',
  key: 'key-of-ada',
  instances: [
    instanceOf(),
    instanceOf({ plugin: 'bot', mcp: false, mcpUrl: null }),
  ],
  ...over,
});

export const DIRECTORY: Directory = {
  computers: [
    computerOf(),
    computerOf({
      id: 'bob',
      name: "Bob's Mini",
      isSelf: false,
      url: 'https://bob.example',
      key: 'key-of-bob',
      instances: [
        instanceOf({ mcpUrl: 'https://bob.example/plugins/todos/default/mcp' }),
        instanceOf({
          name: 'work',
          mcpUrl: 'https://bob.example/plugins/todos/work/mcp',
        }),
        instanceOf({
          plugin: 'notes',
          status: { _tag: 'Starting', line: null },
          mcpUrl: null,
        }),
      ],
    }),
  ],
};

export const forever = (directory: Directory = DIRECTORY) =>
  Stream.concat(Stream.make(directory), Stream.never);

export const hostWith = (directory: Stream.Stream<Directory>) =>
  Layer.effect(
    ConnectServerHost,
    Effect.gen(function* () {
      const scope = yield* Effect.scope;
      const tables = new Map<string, Context.Context<never>>();
      return ConnectServerHost.of({
        table: (source) =>
          Effect.suspend(() => {
            const known = tables.get(source.logicalName);
            if (known !== undefined) return Effect.succeed(known as never);
            return Effect.tap(
              Layer.buildWithScope(Memory.bind(source).layer, scope),
              (built) =>
                Effect.sync(() =>
                  tables.set(source.logicalName, built as never),
                ),
            );
          }),
        status: () => Effect.void,
        directory,
        assets: {
          ref: (file) => `/plugin-assets/c1/bot/default/${file}`,
          list: Effect.succeed([]),
        },
      });
    }),
  );

export const memoryHost = hostWith(forever());
