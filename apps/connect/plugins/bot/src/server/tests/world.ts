import { Effect, Layer, Stream } from 'effect';
import {
  type Directory,
  type DirectoryComputer,
  type DirectoryPlugin,
  PluginHost,
  type PluginSelf,
} from '@kestack/connect/plugin';
import { Memory } from '@kestack/std-toolkit/db/memory';

export const SELF: PluginSelf = {
  computer: { id: 'ada', name: 'Ada-MacBook' },
  plugin: { name: 'bot', hash: '0'.repeat(64) },
};

export const pluginOf = (
  over: Partial<DirectoryPlugin> = {},
): DirectoryPlugin => ({
  name: 'todos',
  hash: 'a'.repeat(64),
  about: 'A short list of to-dos.',
  mcp: true,
  status: { state: 'Ready', detail: null },
  rpcUrl: 'https://ada.example/plugins/todos/rpc',
  mcpUrl: 'https://ada.example/plugins/todos/mcp',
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
  plugins: [pluginOf(), pluginOf({ name: 'bot', mcp: false, mcpUrl: null })],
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
      plugins: [
        pluginOf({ mcpUrl: 'https://bob.example/plugins/todos/mcp' }),
        pluginOf({
          name: 'notes',
          status: { state: 'Starting', detail: null },
          mcpUrl: null,
        }),
      ],
    }),
  ],
};

export const hostOf = (
  directory: Stream.Stream<Directory> = Stream.concat(
    Stream.make(DIRECTORY),
    Stream.never,
  ),
) =>
  Layer.succeed(
    PluginHost,
    PluginHost.of({
      name: 'bot',
      folders: null,
      table: (source) => Memory.make(source).layer,
      step: () => Effect.void,
      self: Effect.succeed(SELF),
      directory,
    }),
  );
