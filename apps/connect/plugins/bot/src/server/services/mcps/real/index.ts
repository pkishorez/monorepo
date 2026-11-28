import { Effect, Layer, Option, Stream, SubscriptionRef } from 'effect';
import {
  type Directory,
  type DirectoryComputer,
  type DirectoryPlugin,
  Plugin,
} from '@kestack/connect/plugin';
import type { Mcp, McpPick } from '../../../rpc/bot/contract/index.js';
import type {
  AgentMcp,
  AgentReach,
  AgentUnavailable,
} from '../../agent/contract/index.js';
import { Mcps } from '../contract/index.js';

const whyOf = (
  computer: DirectoryComputer,
  plugin: DirectoryPlugin,
): string | null => {
  if (!computer.reachable) return `${computer.name} is offline`;
  if (plugin.status === null) return `${plugin.name} has not started`;
  switch (plugin.status.state) {
    case 'Downloading':
      return `${plugin.name} is downloading`;
    case 'Starting':
      return `${plugin.name} is starting`;
    case 'Failed':
      return `${plugin.name} failed to start`;
    case 'Ready':
      return plugin.mcpUrl === null ? `${plugin.name} cannot be reached` : null;
  }
};

const withMcp = (directory: Directory, self: string) =>
  directory.computers.flatMap((computer) =>
    computer.plugins
      .filter((plugin) => plugin.mcp && plugin.name !== self)
      .map((plugin) => ({ computer, plugin })),
  );

export const mcpsOf = (
  directory: Directory,
  self: string,
): ReadonlyArray<Mcp> =>
  withMcp(directory, self).map(({ computer, plugin }) => {
    const why = whyOf(computer, plugin);
    return {
      computer: computer.id,
      computerName: computer.name,
      plugin: plugin.name,
      about: plugin.about,
      available: why === null,
      why,
    };
  });

const missingOf = (directory: Directory, pick: McpPick): AgentUnavailable => {
  const computer = directory.computers.find(
    (each) => each.id === pick.computer,
  );
  return computer === undefined
    ? {
        computerName: 'a Computer no longer in Connect',
        plugin: pick.plugin,
        why: 'that Computer is no longer in Connect',
      }
    : {
        computerName: computer.name,
        plugin: pick.plugin,
        why: `${pick.plugin} is no longer on ${computer.name}`,
      };
};

export const reachOf = (
  directory: Directory,
  self: string,
  picks: ReadonlyArray<McpPick>,
): AgentReach => {
  const listed = withMcp(directory, self);
  const isPick = (pick: McpPick, computer: string, plugin: string) =>
    pick.computer === computer && pick.plugin === plugin;
  const mcps: Array<AgentMcp> = [];
  const unavailable: Array<AgentUnavailable> = [];
  for (const { computer, plugin } of listed) {
    if (!picks.some((pick) => isPick(pick, computer.id, plugin.name))) continue;
    const why = whyOf(computer, plugin);
    if (why === null && plugin.mcpUrl !== null)
      mcps.push({
        computer: computer.id,
        computerName: computer.name,
        plugin: plugin.name,
        about: plugin.about,
        url: plugin.mcpUrl,
        key: computer.key,
      });
    else
      unavailable.push({
        computerName: computer.name,
        plugin: plugin.name,
        why: why ?? `${plugin.name} cannot be reached`,
      });
  }
  for (const pick of picks)
    if (
      !listed.some(({ computer, plugin }) =>
        isPick(pick, computer.id, plugin.name),
      )
    )
      unavailable.push(missingOf(directory, pick));
  return { mcps, unavailable };
};

const same = (a: ReadonlyArray<Mcp>, b: ReadonlyArray<Mcp>) =>
  JSON.stringify(a) === JSON.stringify(b);

const make = Effect.gen(function* () {
  const self = yield* Plugin.self;
  const latest = yield* SubscriptionRef.make<Directory | null>(null);
  yield* Stream.runForEach(Plugin.directory, (directory) =>
    SubscriptionRef.set(latest, directory),
  ).pipe(Effect.forkScoped);
  const known = SubscriptionRef.changes(latest).pipe(
    Stream.filter((directory): directory is Directory => directory !== null),
  );
  return Mcps.of({
    computer: self.computer.name,
    list: known.pipe(
      Stream.map((directory) => mcpsOf(directory, self.plugin.name)),
      Stream.changesWith(same),
    ),
    reach: (picks) =>
      Effect.map(Stream.runHead(known), (first) =>
        reachOf(Option.getOrThrow(first), self.plugin.name, picks),
      ),
  });
});

export const mcpsLive = Layer.effect(Mcps, make);
