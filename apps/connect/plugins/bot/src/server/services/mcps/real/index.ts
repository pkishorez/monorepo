import { Effect, Layer, Option, Stream, SubscriptionRef } from 'effect';
import {
  type Directory,
  type DirectoryComputer,
  type DirectoryInstance,
  Plugin,
} from '@kestack/connect-plugin';
import {
  BotPlugin,
  type Mcp,
  mcpLabel,
  type McpPick,
} from '../../../../plugin.ts';
import type {
  AgentMcp,
  AgentReach,
  AgentUnavailable,
} from '../../agent/contract/index.ts';
import { Mcps } from '../contract/index.ts';

const labelOf = (instance: DirectoryInstance) =>
  mcpLabel({ plugin: instance.plugin, instance: instance.name });

const whyOf = (
  computer: DirectoryComputer,
  instance: DirectoryInstance,
): string | null => {
  const label = labelOf(instance);
  if (!computer.reachable) return `${computer.name} is offline`;
  if (instance.status === null) return `${label} has not started`;
  switch (instance.status._tag) {
    case 'Preparing':
      return `${label} is preparing`;
    case 'Starting':
      return `${label} is starting`;
    case 'Failed':
      return `${label} failed to start`;
    case 'Stopped':
      return `${label} is stopped`;
    case 'Ready':
      return instance.mcpUrl === null ? `${label} cannot be reached` : null;
  }
};

const withMcp = (directory: Directory, self: string) =>
  directory.computers.flatMap((computer) =>
    computer.instances
      .filter((instance) => instance.mcp && instance.plugin !== self)
      .map((instance) => ({ computer, instance })),
  );

const isPick = (
  pick: McpPick,
  computer: DirectoryComputer,
  instance: DirectoryInstance,
) =>
  pick.computer === computer.id &&
  pick.plugin === instance.plugin &&
  pick.instance === instance.name;

export const selfNameOf = (directory: Directory) =>
  directory.computers.find((computer) => computer.isSelf)?.name ??
  'this Computer';

export const mcpsOf = (
  directory: Directory,
  self: string,
): ReadonlyArray<Mcp> =>
  withMcp(directory, self).map(({ computer, instance }) => {
    const why = whyOf(computer, instance);
    return {
      computer: computer.id,
      computerName: computer.name,
      plugin: instance.plugin,
      instance: instance.name,
      about: instance.about,
      available: why === null,
      why,
    };
  });

const missingOf = (directory: Directory, pick: McpPick): AgentUnavailable => {
  const computer = directory.computers.find(
    (each) => each.id === pick.computer,
  );
  const label = mcpLabel(pick);
  return computer === undefined
    ? {
        computerName: 'a Computer no longer in Connect',
        plugin: pick.plugin,
        instance: pick.instance,
        why: 'that Computer is no longer in Connect',
      }
    : {
        computerName: computer.name,
        plugin: pick.plugin,
        instance: pick.instance,
        why: `${label} is no longer on ${computer.name}`,
      };
};

export const reachOf = (
  directory: Directory,
  self: string,
  picks: ReadonlyArray<McpPick>,
): AgentReach => {
  const listed = withMcp(directory, self);
  const mcps: Array<AgentMcp> = [];
  const unavailable: Array<AgentUnavailable> = [];
  for (const { computer, instance } of listed) {
    if (!picks.some((pick) => isPick(pick, computer, instance))) continue;
    const why = whyOf(computer, instance);
    if (why === null && instance.mcpUrl !== null)
      mcps.push({
        computer: computer.id,
        computerName: computer.name,
        plugin: instance.plugin,
        instance: instance.name,
        about: instance.about,
        url: instance.mcpUrl,
        key: computer.key,
      });
    else
      unavailable.push({
        computerName: computer.name,
        plugin: instance.plugin,
        instance: instance.name,
        why: why ?? `${labelOf(instance)} cannot be reached`,
      });
  }
  for (const pick of picks)
    if (
      !listed.some(({ computer, instance }) => isPick(pick, computer, instance))
    )
      unavailable.push(missingOf(directory, pick));
  return { computer: selfNameOf(directory), mcps, unavailable };
};

const same = (a: ReadonlyArray<Mcp>, b: ReadonlyArray<Mcp>) =>
  JSON.stringify(a) === JSON.stringify(b);

export const followMcps = (directory: Stream.Stream<Directory>, self: string) =>
  Effect.gen(function* () {
    const latest = yield* SubscriptionRef.make<Directory | null>(null);
    yield* Stream.runForEach(directory, (now) =>
      SubscriptionRef.set(latest, now),
    ).pipe(Effect.forkScoped);
    const known = SubscriptionRef.changes(latest).pipe(
      Stream.filter((now): now is Directory => now !== null),
    );
    return Mcps.of({
      list: known.pipe(
        Stream.map((now) => mcpsOf(now, self)),
        Stream.changesWith(same),
      ),
      reach: (picks: ReadonlyArray<McpPick>) =>
        Effect.map(Stream.runHead(known), (first) =>
          reachOf(Option.getOrThrow(first), self, picks),
        ),
    });
  });

export const McpsReal = Layer.effect(
  Mcps,
  Effect.flatMap(Plugin.directory, (directory) =>
    followMcps(directory, BotPlugin.name),
  ),
);
