import type {
  ContentBlock,
  SessionUpdate,
  ToolCall,
} from '@agentclientprotocol/sdk/unstable';
import type {
  Out,
  Request,
} from '../../../harness/antigravity/contract/index.ts';
import {
  cut,
  field,
  isObject,
  itemsOfForm,
  json,
  oneLine,
  optional,
  str,
  type FileEdit,
  type Image,
  type Item,
  type Part,
  type Projected,
  type Question,
  type Context,
  type Entry,
  type Todo,
  type Tool,
} from '../../shared/index.ts';

const WARNING = 'agy.security.warning';

const PLAN: Readonly<Record<string, Todo['status']>> = {
  pending: 'pending',
  in_progress: 'running',
  completed: 'done',
};

const listOf = (value: unknown, key: string): ReadonlyArray<unknown> => {
  const list = isObject(value) ? value[key] : undefined;
  return Array.isArray(list) ? list : [];
};

const textOf = (blocks: ReadonlyArray<ContentBlock>): string =>
  blocks
    .flatMap((block) => (block.type === 'text' ? [block.text] : []))
    .join('');

const imagesOf = (blocks: ReadonlyArray<ContentBlock>): Array<Image> =>
  blocks.flatMap((block) =>
    block.type === 'image'
      ? [{ mediaType: block.mimeType, data: block.data }]
      : [],
  );

export const itemsOfAsk = (input: unknown): ReadonlyArray<Item> =>
  listOf(input, 'questions').flatMap((question, index): ReadonlyArray<Item> => {
    const text = field(question, 'question');
    if (text === undefined) return [];
    return [
      {
        id: String(index),
        text,
        choices: listOf(question, 'options').flatMap((option) =>
          typeof option === 'string' ? [{ id: option, label: option }] : [],
        ),
        multiple: isObject(question) && question['is_multi_select'] === true,
        other: true,
        secret: false,
      },
    ];
  });

const filesOf = (
  call: Pick<ToolCall, 'content' | 'locations'>,
): ReadonlyArray<FileEdit> => {
  const diffs = (call.content ?? []).flatMap(
    (content): ReadonlyArray<FileEdit> =>
      content.type === 'diff'
        ? [
            {
              path: content.path,
              op: 'edit',
              after: content.newText,
              ...optional('before', content.oldText ?? undefined),
            },
          ]
        : [],
  );
  if (diffs.length > 0) return diffs;
  return (call.locations ?? []).map((location) => ({
    path: location.path,
    op: 'edit',
  }));
};

const pathOf = (
  call: Pick<ToolCall, 'locations' | 'rawInput'>,
): string | undefined =>
  call.locations?.[0]?.path ??
  field(call.rawInput, 'AbsolutePath') ??
  field(call.rawInput, 'TargetFile') ??
  field(call.rawInput, 'path');

const toolOf = (call: ToolCall): Tool => {
  const name = call.name ?? call.kind ?? 'tool';
  const title = oneLine(call.title || name);
  const base = { type: 'tool' as const, id: call.toolCallId, name, title };
  const input = call.rawInput;
  if (name === 'ask_question')
    return { ...base, kind: 'question', items: itemsOfAsk(input) };
  switch (call.kind) {
    case 'execute':
      return {
        ...base,
        kind: 'command',
        command: field(input, 'CommandLine') ?? call.title,
        ...optional('cwd', field(input, 'Cwd')),
        ...optional('description', field(input, 'toolSummary')),
      };
    case 'read':
      return { ...base, kind: 'read', path: pathOf(call) ?? call.title };
    case 'edit':
      return { ...base, kind: 'edit', files: filesOf(call) };
    case 'delete':
    case 'move':
      return {
        ...base,
        kind: 'edit',
        files: filesOf(call).map((file) => ({
          ...file,
          op: call.kind === 'move' ? 'move' : 'delete',
        })),
      };
    case 'search':
      return {
        ...base,
        kind: 'search',
        pattern: field(input, 'Query') ?? field(input, 'Pattern') ?? call.title,
        ...optional('path', pathOf(call)),
      };
    case 'fetch': {
      const url = field(input, 'Url') ?? field(input, 'url');
      return {
        ...base,
        kind: 'web',
        ...optional('url', url),
        ...optional('query', field(input, 'query') ?? field(input, 'Query')),
      };
    }
    default:
      return { ...base, kind: 'other', input: json(input) };
  }
};

const outputOf = (content: ToolCall['content']): string =>
  (content ?? [])
    .flatMap((item) =>
      item.type === 'content' && item.content.type === 'text'
        ? [item.content.text]
        : [],
    )
    .join('\n');

const updateOf = (
  update: SessionUpdate,
  agent: string | null,
  limit: number,
): Projected | undefined => {
  switch (update.sessionUpdate) {
    case 'agent_message_chunk':
    case 'agent_thought_chunk': {
      if (update.content.type !== 'text') return undefined;
      return {
        agent,
        role: 'assistant',
        parts: [
          {
            type: 'chunk',
            channel:
              update.sessionUpdate === 'agent_message_chunk'
                ? 'text'
                : 'reasoning',
            text: update.content.text,
            ...optional('stream', update.messageId ?? undefined),
          },
        ],
      };
    }
    case 'tool_call':
      return { agent, role: 'assistant', parts: [toolOf(update)] };
    case 'tool_call_update': {
      if (update.status !== 'completed' && update.status !== 'failed')
        return undefined;
      const { text, truncated } = cut(outputOf(update.content ?? []), limit);
      const files = (update.content ?? []).some((item) => item.type === 'diff')
        ? filesOf({ content: update.content ?? [], locations: [] })
        : [];
      return {
        agent,
        role: 'tool',
        parts: [
          {
            type: 'result',
            call: update.toolCallId,
            output: text,
            truncated,
            error: update.status === 'failed',
            ...(files.length === 0 ? {} : { files }),
          },
        ],
      };
    }
    case 'plan':
      return {
        agent,
        role: 'assistant',
        parts: [
          {
            type: 'plan',
            todos: update.entries.map((entry) => ({
              text: entry.content,
              status: PLAN[entry.status] ?? 'pending',
            })),
          },
        ],
      };
    case 'usage_update':
      return {
        agent,
        role: 'system',
        parts: [{ type: 'context', used: update.used, size: update.size }],
      };
    case 'notice':
      return {
        agent,
        role: 'system',
        parts: [{ type: 'notice', text: update.title }],
      };
    default:
      return undefined;
  }
};

const warningOf = (
  request: Extract<Request, { readonly method: 'session/request_permission' }>,
) =>
  request.params.options.flatMap((option) => {
    const warning = str(option._meta?.[WARNING]);
    return warning === undefined ? [] : [warning];
  })[0];

export const questionOf = (request: Request): Question | undefined => {
  if (request.method === 'session/request_permission') {
    const { toolCall, options } = request.params;
    const choice = toolCall.toolCallId.startsWith('interaction_');
    const detail = warningOf(request);
    return {
      type: 'question',
      request: String(request.id),
      call: toolCall.toolCallId,
      kind: choice ? 'question' : 'approval',
      title: oneLine(toolCall.title ?? 'Allow this?'),
      ...optional('detail', detail),
      items: [
        {
          id: 'decision',
          text: toolCall.title ?? 'Allow this?',
          choices: options.map((option) => ({
            id: option.optionId,
            label: option.name,
          })),
          multiple: false,
          other: false,
          secret: false,
        },
      ],
    };
  }
  const params: unknown = request.params;
  const call = field(params, 'toolCallId');
  const message = field(params, 'message') ?? 'Antigravity has a question';
  if (field(params, 'mode') === 'url')
    return {
      type: 'question',
      request: String(request.id),
      ...optional('call', call),
      kind: 'approval',
      title: oneLine(message),
      ...optional('detail', field(params, 'url')),
      items: [
        {
          id: 'decision',
          text: message,
          choices: [
            { id: 'accept', label: 'Done' },
            { id: 'decline', label: 'Decline' },
          ],
          multiple: false,
          other: false,
          secret: false,
        },
      ],
    };
  const items = itemsOfForm(
    isObject(params) ? params['requestedSchema'] : undefined,
  );
  const first = items[0];
  return {
    type: 'question',
    request: String(request.id),
    ...optional('call', call),
    kind: 'question',
    title: oneLine(
      items.length === 1 && first !== undefined ? first.text : message,
    ),
    items,
  };
};

export const project = (
  entry: Entry<Out>,
  context: Required<Context>,
): Projected | undefined => {
  const out = entry.record;
  switch (out._tag) {
    case 'Record': {
      const agent =
        out.record.sessionId === context.session ? null : out.record.sessionId;
      return updateOf(out.record.update, agent, context.limit);
    }
    case 'Requested': {
      const question = questionOf(out.request);
      return question === undefined
        ? undefined
        : { agent: null, role: 'assistant', parts: [question] };
    }
    case 'Steered':
      return {
        agent: null,
        role: 'user',
        parts: [
          {
            type: 'prompt',
            text: textOf(out.message),
            images: imagesOf(out.message),
            steered: true,
          },
        ],
      };
    case 'Ended': {
      const usage = out.result?.usage;
      const parts: Array<Part> = [
        {
          type: 'end',
          status: out.status,
          ...optional('error', out.error?.message),
          ...(usage === undefined || usage === null
            ? {}
            : {
                usage: {
                  input: usage.inputTokens,
                  output: usage.outputTokens,
                  ...(usage.cachedReadTokens == null
                    ? {}
                    : { cacheRead: usage.cachedReadTokens }),
                  ...(usage.cachedWriteTokens == null
                    ? {}
                    : { cacheWrite: usage.cachedWriteTokens }),
                },
              }),
        },
      ];
      return { agent: null, role: 'system', parts };
    }
    default:
      return undefined;
  }
};
