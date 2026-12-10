import type {
  SDKMessage,
  SDKResultMessage,
} from '@anthropic-ai/claude-agent-sdk';
import type {
  ClaudeRequest,
  Out,
} from '../../../harness/claude/contract/index.ts';
import {
  cut,
  field,
  isObject,
  itemsOfForm,
  num,
  oneLine,
  str,
  type Context,
  type Entry,
  type Image,
  type Part,
  type Projected,
  type Question,
  type Usage,
} from '../../shared/index.ts';
import { itemsOf, questionTitle, toolOf } from './tools.ts';

const AGENT_NOTE = /^agentId: \S+ \(use SendMessage/;

const blocksOf = (
  message: unknown,
): ReadonlyArray<{
  readonly [key: string]: unknown;
}> => {
  const content = isObject(message) ? message['content'] : undefined;
  return Array.isArray(content) ? content.filter(isObject) : [];
};

const imageOf = (block: {
  readonly [key: string]: unknown;
}): Image | undefined => {
  const source = block['source'];
  if (block['type'] !== 'image' || !isObject(source)) return undefined;
  if (source['type'] === 'base64') {
    const mediaType = str(source['media_type']);
    const data = str(source['data']);
    return data === undefined
      ? undefined
      : { data, ...(mediaType === undefined ? {} : { mediaType }) };
  }
  const url = str(source['url']);
  return url === undefined ? undefined : { url };
};

const imagesOf = (content: unknown): ReadonlyArray<Image> =>
  Array.isArray(content)
    ? content.flatMap((block) => {
        const image = isObject(block) ? imageOf(block) : undefined;
        return image === undefined ? [] : [image];
      })
    : [];

const textOf = (content: unknown): string => {
  if (typeof content === 'string') return content;
  if (!Array.isArray(content)) return '';
  return content
    .flatMap((block) => {
      if (!isObject(block)) return [];
      if (block['type'] === 'text') {
        const text = typeof block['text'] === 'string' ? block['text'] : '';
        return AGENT_NOTE.test(text) ? [] : [text];
      }
      return block['type'] === 'image' ? [] : [JSON.stringify(block)];
    })
    .join('\n');
};

const assistantParts = (message: unknown): ReadonlyArray<Part> =>
  blocksOf(message).flatMap((block): ReadonlyArray<Part> => {
    switch (block['type']) {
      case 'text': {
        const text = str(block['text']);
        return text === undefined ? [] : [{ type: 'text', text }];
      }
      case 'thinking': {
        const text = str(block['thinking']);
        return text === undefined ? [] : [{ type: 'reasoning', text }];
      }
      case 'tool_use':
      case 'server_tool_use':
      case 'mcp_tool_use':
        return [
          toolOf(
            field(block, 'id') ?? '',
            field(block, 'name') ?? 'unknown',
            block['input'],
          ),
        ];
      default:
        return [];
    }
  });

const resultParts = (message: unknown, limit: number): ReadonlyArray<Part> =>
  blocksOf(message).flatMap((block): ReadonlyArray<Part> => {
    if (block['type'] !== 'tool_result') return [];
    const { text, truncated } = cut(textOf(block['content']), limit);
    const images = imagesOf(block['content']);
    return [
      {
        type: 'result',
        call: field(block, 'tool_use_id') ?? '',
        output: text,
        truncated,
        error: block['is_error'] === true,
        ...(images.length === 0 ? {} : { images }),
      },
    ];
  });

const promptOf = (message: unknown, steered: boolean): Part => {
  const content = isObject(message) ? message['content'] : undefined;
  return {
    type: 'prompt',
    text: textOf(content),
    images: [...imagesOf(content)],
    steered,
  };
};

const userParts = (
  record: Extract<SDKMessage, { readonly type: 'user' }>,
  limit: number,
): Projected | undefined => {
  const agent = record.parent_tool_use_id;
  const results = resultParts(record.message, limit);
  if (results.length > 0) return { agent, role: 'tool', parts: results };
  if (agent === null || record.isSynthetic === true) return undefined;
  return { agent, role: 'user', parts: [promptOf(record.message, false)] };
};

const deltaOf = (event: unknown): Part | undefined => {
  if (!isObject(event) || event['type'] !== 'content_block_delta')
    return undefined;
  const delta = event['delta'];
  if (!isObject(delta)) return undefined;
  if (delta['type'] === 'text_delta' && typeof delta['text'] === 'string')
    return { type: 'chunk', channel: 'text', text: delta['text'] };
  if (
    delta['type'] === 'thinking_delta' &&
    typeof delta['thinking'] === 'string'
  )
    return { type: 'chunk', channel: 'reasoning', text: delta['thinking'] };
  return undefined;
};

const recordOf = (record: SDKMessage, limit: number): Projected | undefined => {
  switch (record.type) {
    case 'assistant':
      return {
        agent: record.parent_tool_use_id,
        role: 'assistant',
        parts: assistantParts(record.message),
      };
    case 'user':
      return userParts(record, limit);
    case 'stream_event': {
      const chunk = deltaOf(record.event);
      return chunk === undefined
        ? undefined
        : {
            agent: record.parent_tool_use_id,
            role: 'assistant',
            parts: [chunk],
          };
    }
    case 'system':
      return record.subtype === 'compact_boundary'
        ? {
            agent: null,
            role: 'system',
            parts: [{ type: 'notice', text: 'Context compacted' }],
          }
        : undefined;
    default:
      return undefined;
  }
};

const elicitationOf = (
  request: Extract<ClaudeRequest, { readonly elicitation: unknown }>,
): Question => {
  const { elicitation } = request;
  const title =
    elicitation.title ??
    elicitation.displayName ??
    `${elicitation.serverName} asks`;
  const detail =
    elicitation.mode === 'url'
      ? [elicitation.message, elicitation.url].filter(Boolean).join('\n')
      : elicitation.message;
  const items = itemsOfForm(elicitation.requestedSchema);
  return {
    type: 'question',
    request: request.options.requestId,
    kind: 'question',
    title: oneLine(title),
    ...(detail === '' ? {} : { detail }),
    items:
      items.length > 0
        ? items
        : [
            {
              id: 'decision',
              text: elicitation.message,
              choices: [
                { id: 'accept', label: 'Accept' },
                { id: 'decline', label: 'Decline' },
              ],
              multiple: false,
              other: false,
              secret: false,
            },
          ],
  };
};

export const questionOf = (request: ClaudeRequest): Question => {
  if ('elicitation' in request) return elicitationOf(request);
  const call = request.options.toolUseID;
  const base = {
    type: 'question' as const,
    request: request.options.requestId,
    call,
  };
  if (request.toolName === 'ExitPlanMode') {
    const plan = str(request.input['plan']);
    return {
      ...base,
      kind: 'approval',
      title: 'Approve the plan?',
      ...(plan === undefined ? {} : { detail: plan }),
      items: [
        {
          id: 'decision',
          text: 'Start on this plan?',
          choices: [
            { id: 'allow', label: 'Approve' },
            { id: 'deny', label: 'Keep planning' },
          ],
          multiple: false,
          other: true,
          secret: false,
        },
      ],
    };
  }
  if (request.toolName === 'AskUserQuestion') {
    const items = itemsOf(request.input);
    return {
      ...base,
      kind: 'question',
      title: oneLine(questionTitle(items) ?? 'Claude has a question'),
      items,
    };
  }
  const name = request.options.displayName ?? request.toolName;
  const what = request.options.description;
  const detail = request.options.decisionReason ?? request.options.blockedPath;
  const always = (request.options.suggestions ?? []).some(
    (suggestion) =>
      suggestion.type === 'addRules' || suggestion.destination === 'session',
  );
  return {
    ...base,
    kind: 'approval',
    title: oneLine(
      request.options.title ??
        `Allow ${name}${what === undefined ? '' : `: ${what}`}?`,
    ),
    ...(detail === undefined ? {} : { detail }),
    items: [
      {
        id: 'decision',
        text: 'Allow this?',
        choices: [
          { id: 'allow', label: 'Allow' },
          ...(always ? [{ id: 'always', label: 'Always allow' }] : []),
          { id: 'deny', label: 'Deny' },
        ],
        multiple: false,
        other: false,
        secret: false,
      },
    ],
  };
};

const usageOf = (result: SDKResultMessage): Usage => {
  const usage: unknown = result.usage;
  const cacheRead = isObject(usage)
    ? num(usage['cache_read_input_tokens'])
    : undefined;
  const cacheWrite = isObject(usage)
    ? num(usage['cache_creation_input_tokens'])
    : undefined;
  return {
    input: (isObject(usage) ? num(usage['input_tokens']) : undefined) ?? 0,
    output: (isObject(usage) ? num(usage['output_tokens']) : undefined) ?? 0,
    ...(cacheRead === undefined ? {} : { cacheRead }),
    ...(cacheWrite === undefined ? {} : { cacheWrite }),
    cost: result.total_cost_usd,
  };
};

const contextOf = (result: SDKResultMessage): Part | undefined => {
  const usage: unknown = result.usage;
  const iterations = isObject(usage) ? usage['iterations'] : undefined;
  const last: unknown = Array.isArray(iterations)
    ? iterations.at(-1)
    : undefined;
  if (!isObject(last)) return undefined;
  const used = [
    'input_tokens',
    'cache_read_input_tokens',
    'cache_creation_input_tokens',
    'output_tokens',
  ].reduce((sum, key) => sum + (num(last[key]) ?? 0), 0);
  const sizes = Object.values(result.modelUsage ?? {}).flatMap((model) => {
    const size = num(model?.contextWindow);
    return size === undefined ? [] : [size];
  });
  const size = sizes.length === 0 ? undefined : Math.max(...sizes);
  return { type: 'context', used, ...(size === undefined ? {} : { size }) };
};

const errorOf = (
  out: Extract<Out, { readonly _tag: 'Ended' }>,
): string | undefined => {
  if (out.error !== undefined) return out.error;
  if (out.status !== 'failed' || out.result === undefined) return undefined;
  const result = out.result;
  if (result.subtype !== 'success')
    return result.errors.join('\n') || result.subtype;
  return result.result;
};

const endOf = (out: Extract<Out, { readonly _tag: 'Ended' }>): Projected => {
  const error = errorOf(out);
  const context = out.result === undefined ? undefined : contextOf(out.result);
  return {
    agent: null,
    role: 'system',
    parts: [
      {
        type: 'end',
        status: out.status,
        ...(error === undefined ? {} : { error }),
        ...(out.result === undefined ? {} : { usage: usageOf(out.result) }),
      },
      ...(context === undefined ? [] : [context]),
    ],
  };
};

export const project = (
  entry: Entry<Out>,
  context: Required<Context>,
): Projected | undefined => {
  const out = entry.record;
  switch (out._tag) {
    case 'Record':
      return recordOf(out.record, context.limit);
    case 'Requested':
      return {
        agent: null,
        role: 'assistant',
        parts: [questionOf(out.request)],
      };
    case 'Steered':
      return {
        agent: null,
        role: 'user',
        parts: [promptOf(out.message.message, true)],
      };
    case 'Ended':
      return endOf(out);
    default:
      return undefined;
  }
};
