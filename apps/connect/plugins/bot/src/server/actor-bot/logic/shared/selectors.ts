import type {
  Directory,
  DirectoryComputer,
  DirectoryInstance,
} from '@kestack/connect-plugin';
import type { InstanceOf } from '@kestack/kabuki/types';
import {
  type Mcp,
  mcpLabel,
  type McpPick,
} from '../../../../contract/index.ts';
import type {
  AgentMcp,
  AgentReach,
  AgentUnavailable,
} from '../../../services/agent/contract/index.ts';
import type { BotShape } from './shape.ts';

type Bot = InstanceOf<typeof BotShape>;

export const replyOf = ({ model }: Bot, chat: string) =>
  model.replies.find((reply) => reply.chat === chat);

export const answeringOf = ({ model }: Bot) =>
  model.replies
    .filter(({ phase }) => phase !== 'claimed')
    .map(({ chat }) => chat);

export const chatInputOf = (bot: Bot, chat: string) => {
  const { answer, prompt, mcps, web } = replyOf(bot, chat)!;
  return { chat, answer, prompt, mcps, web };
};

export const chatPropsOf = (bot: Bot, chat: string) => ({
  stopping: replyOf(bot, chat)?.phase === 'stopping',
});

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

const selfNameOf = (directory: Directory) =>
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

export const sameMcps = (a: ReadonlyArray<Mcp>, b: ReadonlyArray<Mcp>) =>
  JSON.stringify(a) === JSON.stringify(b);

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
