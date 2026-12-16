import { Effect } from 'effect';
import type {
  AgentService,
  Entry,
  Natives,
  Request,
} from '@kestack/ai-toolkit/agent';
import { agent as projection } from '@kestack/ai-toolkit/projection';
import type { Provider, Tokens } from '@kestack/connect-plugin-contract/shared';
import { Door } from '../../../../../../../services/door/contract/index.js';

const DOOR_TOOL = `mcp__${Door.SERVER}__`;

const ALLOW = new Set([
  'allow',
  'accept',
  'approve',
  'yes',
  'once',
  'allow_once',
]);
const DENY = new Set(['deny', 'decline', 'reject', 'no', 'cancel']);

const NOT_HERE =
  'Only this app’s own tools and the web may be used in this Chat.';

const WEB_TOOLS = ['WebSearch', 'WebFetch'];

const CLAUDE_DENIED = [
  'Bash',
  'BashOutput',
  'KillShell',
  'Read',
  'Write',
  'Edit',
  'MultiEdit',
  'NotebookEdit',
  'Glob',
  'Grep',
  'LS',
  'Task',
  'Agent',
  'TodoWrite',
  'Skill',
  'SlashCommand',
  'ListMcpResourcesTool',
  'ReadMcpResourceTool',
];

const doorNamespace = Door.SERVER.replace(/[^A-Za-z0-9_-]/g, '_');

export const nativeFor = (provider: Provider): Natives[Provider] => {
  switch (provider) {
    case 'claude':
      return {
        tools: [...WEB_TOOLS],
        allowedTools: [`mcp__${Door.SERVER}`, ...WEB_TOOLS],
        disallowedTools: [...CLAUDE_DENIED],
      } satisfies Natives['claude'];
    case 'opencode':
      return {
        permissions: [
          { action: '*', resource: '*', effect: 'deny' },
          { action: `${doorNamespace}_*`, resource: '*', effect: 'allow' },
          { action: 'webfetch', resource: '*', effect: 'allow' },
          { action: 'websearch', resource: '*', effect: 'allow' },
        ],
      } as Natives['opencode'];
    case 'antigravity':
      return { flags: { sandbox: true } } satisfies Natives['antigravity'];
    case 'codex':
      return {} satisfies Natives['codex'];
  }
};

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

const toolNameOf = (request: Request) => {
  const native = request.native;
  if (!isObject(native)) return '';
  for (const key of ['toolName', 'tool', 'name'])
    if (typeof native[key] === 'string') return native[key] as string;
  return '';
};

const serverOf = (native: unknown) => {
  if (!isObject(native) || !isObject(native['params'])) return undefined;
  const { serverName, toolCall } = native['params'];
  if (native['method'] === 'mcpServer/elicitation/request') return serverName;
  return native['method'] === 'session/request_permission' &&
    isObject(toolCall) &&
    toolCall['name'] === 'call_mcp_tool' &&
    isObject(toolCall['rawInput'])
    ? toolCall['rawInput']['ServerName']
    : undefined;
};

export const allowedRequest = (request: Request) => {
  const native = request.native;
  const name = toolNameOf(request);
  const ours = name.startsWith(DOOR_TOOL) || serverOf(native) === Door.SERVER;
  const web = /^(web_?search|web_?fetch)$/i.test(
    name.replace(/^mcp__.*__/, ''),
  );
  return ours || web;
};

export const replyFor = (request: Request, allow: boolean, text: string) => {
  const item = request.items[0];
  if (item === undefined)
    return { decision: { choices: [allow ? 'allow' : 'deny'], text } };
  const wanted = allow ? ALLOW : DENY;
  const choice =
    item.choices.find((each) => wanted.has(each.id.toLowerCase())) ??
    (allow ? item.choices[0] : item.choices.at(-1));
  return allow || choice !== undefined
    ? {
        [item.id]: {
          choices: choice === undefined ? [] : [choice.id],
          text,
        },
      }
    : null;
};

export const decide = (
  harness: AgentService,
  session: string,
  request: Request,
) => {
  const allow = allowedRequest(request);
  return Effect.ignore(
    harness.respond(
      session,
      request.id,
      replyFor(request, allow, allow ? '' : NOT_HERE) as Parameters<
        AgentService['respond']
      >[2],
    ),
  );
};

const usageOf = (entry: Entry): Tokens | null => {
  const message = projection.project({ id: 'end', entry });
  const end = message?.parts.find((part) => part.type === 'end');
  const usage = end !== undefined && 'usage' in end ? end.usage : undefined;
  return usage === undefined
    ? null
    : { input: usage.input, output: usage.output };
};

export const streamedOf = (entry: Entry) => {
  const event = entry.event;
  return {
    _tag: 'Streamed' as const,
    event: {
      kind: 'agent' as const,
      at: entry.at,
      data: JSON.stringify(entry),
    },
    session: entry.session,
    usage: event._tag === 'Ended' ? usageOf(entry) : null,
    ending:
      event._tag === 'Ended'
        ? {
            status:
              event.status === 'cancelled' || event.status === 'failed'
                ? event.status
                : ('completed' as const),
            error: event.error ?? null,
          }
        : null,
  };
};
