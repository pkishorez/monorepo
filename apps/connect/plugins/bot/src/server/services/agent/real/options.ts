import type { McpServerConfig } from '@anthropic-ai/claude-agent-sdk';
import type { ClaudeOptions } from '@kestack/ai-toolkit/harness/claude';
import { KEY_HEADER } from '@kestack/connect/link';
import type { AgentInput, AgentMcp } from '../contract/index.js';

export type Servers = ReadonlyMap<string, AgentMcp>;

const SLUG_MAX = 20;

const slug = (text: string) =>
  text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+/, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/, '') || 'computer';

export const serversOf = (mcps: ReadonlyArray<AgentMcp>): Servers => {
  const servers = new Map<string, AgentMcp>();
  for (const mcp of mcps) {
    const base = `${slug(mcp.computerName)}-${mcp.plugin}`;
    let name = base;
    for (let n = 2; servers.has(name); n++) name = `${base}-${n}`;
    servers.set(name, mcp);
  }
  return servers;
};

const toolsOf = (input: AgentInput, servers: Servers) => {
  const listed = [...servers].map(
    ([name, mcp]) =>
      `- ${mcp.plugin} on ${mcp.computerName} (MCP server "${name}"): ${mcp.about}`,
  );
  if (listed.length > 0)
    return `Your only tools are the MCPs of the Connect Plugins the User picked for this chat:\n${listed.join('\n')}`;
  return input.unavailable.length === 0
    ? 'The User gave this chat no MCPs, so you have no tools at all: answer from what you know, and say so when a request needs a tool.'
    : 'None of the MCPs the User picked for this chat can be used now, so you have no tools at all: answer from what you know, and say so when a request needs a tool.';
};

const unavailableOf = (input: AgentInput) =>
  input.unavailable.length === 0
    ? []
    : [
        `The User also picked these MCPs, which cannot be used now:\n${input.unavailable
          .map(
            ({ plugin, computerName, why }) =>
              `- ${plugin} on ${computerName}: ${why}`,
          )
          .join(
            '\n',
          )}\nWhen a request needs one of them, tell the User it is unavailable and why.`,
      ];

const promptOf = (input: AgentInput, servers: Servers) =>
  [
    `You are the bot of Connect, chatting with its User in the Connect App. You run on their Computer "${input.computer}".`,
    'You have no built-in tools: no files, no shell, no web.',
    toolsOf(input, servers),
    ...unavailableOf(input),
    'Answer plainly and briefly.',
  ].join('\n\n');

export const optionsOf = (
  input: AgentInput,
  servers: Servers,
): ClaudeOptions => {
  const mcpServers: Record<string, McpServerConfig> = {};
  for (const [name, mcp] of servers)
    mcpServers[name] = {
      type: 'http',
      url: mcp.url,
      headers: { [KEY_HEADER]: mcp.key },
    };
  return {
    tools: [],
    mcpServers,
    strictMcpConfig: true,
    settingSources: [],
    systemPrompt: promptOf(input, servers),
    permissionMode: 'bypassPermissions',
    allowDangerouslySkipPermissions: true,
    includePartialMessages: true,
    env: { ...process.env, ENABLE_TOOL_SEARCH: 'false' },
  };
};
