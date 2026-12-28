import type {
  ItemCompleted,
  ServerNotification,
  ServerRequest,
} from '../../../harness/codex/contract/index.ts';
import {
  itemsOfForm,
  oneLine,
  optional,
  type Choice,
  type Context,
  type Image,
  type Item,
  type Part,
  type Projected,
  type Question,
  type Todo,
} from '../../shared/index.ts';
import { isTool, resultOf, shellCommand, toolOf } from './tools.ts';

type ThreadItem = ItemCompleted['params']['item'];
type UserMessage = Extract<ThreadItem, { readonly type: 'userMessage' }>;

const DECISIONS: Readonly<Record<string, string>> = {
  accept: 'Allow',
  acceptForSession: 'Allow for this session',
  acceptWithExecpolicyAmendment: 'Always allow this command',
  applyNetworkPolicyAmendment: 'Allow this network access',
  decline: 'Deny',
  cancel: 'Deny and stop',
};

const PLAN: Readonly<Record<string, Todo['status']>> = {
  pending: 'pending',
  inProgress: 'running',
  completed: 'done',
};

export const promptOf = (item: UserMessage, steered: boolean): Part => ({
  type: 'prompt',
  text: item.content
    .flatMap((input) => (input.type === 'text' ? [input.text] : []))
    .join('\n'),
  images: item.content.flatMap((input): ReadonlyArray<Image> => {
    if (input.type === 'localImage') return [{ path: input.path }];
    if (input.type === 'image' && 'url' in input) return [{ url: input.url }];
    return [];
  }),
  steered,
});

const completedOf = (
  item: ThreadItem,
  agent: string | null,
  limit: number,
): Projected | undefined => {
  if (isTool(item))
    return {
      agent,
      parts: [resultOf(item, limit)],
    };
  switch (item.type) {
    case 'userMessage':
      return agent === null
        ? undefined
        : { agent, parts: [promptOf(item, false)] };
    case 'subAgentActivity':
      return {
        agent,
        parts: [
          item.kind === 'started'
            ? {
                type: 'agent',
                id: item.agentThreadId,
                title: item.agentPath,
                ...optional('model', item.model ?? undefined),
              }
            : { type: 'agent', id: item.agentThreadId },
        ],
      };
    case 'contextCompaction':
      return {
        agent,
        parts: [{ type: 'notice', text: 'Context compacted' }],
      };
    case 'enteredReviewMode':
      return {
        agent,
        parts: [{ type: 'notice', text: 'Review started' }],
      };
    case 'exitedReviewMode':
      return {
        agent,
        parts: [{ type: 'notice', text: 'Review finished' }],
      };
    default:
      return undefined;
  }
};

export const raw = (
  record: ServerNotification,
  { session, limit }: Context,
): Projected | undefined => {
  const thread =
    'threadId' in record.params && typeof record.params.threadId === 'string'
      ? record.params.threadId
      : session;
  const agent = thread === session ? null : thread;
  switch (record.method) {
    case 'item/started': {
      const { item } = record.params;
      return isTool(item) ? { agent, parts: [toolOf(item)] } : undefined;
    }
    case 'item/completed':
      return completedOf(record.params.item, agent, limit);
    case 'turn/plan/updated':
      return {
        agent,
        parts: [
          {
            type: 'plan',
            todos: record.params.plan.map(({ step, status }) => ({
              text: step,
              status: PLAN[status] ?? 'pending',
            })),
          },
        ],
      };
    case 'thread/tokenUsage/updated': {
      const { last, modelContextWindow } = record.params.tokenUsage;
      return {
        agent,
        parts: [
          {
            type: 'context',
            used: last.totalTokens,
            ...(modelContextWindow === null
              ? {}
              : { size: modelContextWindow }),
          },
        ],
      };
    }
    case 'turn/started':
      return agent === null
        ? undefined
        : { agent, parts: [{ type: 'start', by: 'agent' }] };
    case 'turn/completed': {
      const { turn } = record.params;
      if (agent === null) return undefined;
      return {
        agent,
        parts: [
          {
            type: 'end',
            status:
              turn.status === 'completed'
                ? 'completed'
                : turn.status === 'interrupted'
                  ? 'cancelled'
                  : 'failed',
            ...(turn.error === null ? {} : { error: turn.error.message }),
          },
        ],
      };
    }
    case 'error': {
      const { error, willRetry } = record.params;
      return {
        agent,
        parts: [
          {
            type: 'error',
            message: willRetry ? `${error.message} (retrying)` : error.message,
          },
        ],
      };
    }
    default:
      return undefined;
  }
};

const decision = (choices: ReadonlyArray<Choice>): Item => ({
  id: 'decision',
  text: 'Allow this?',
  choices,
  multiple: false,
  other: false,
  secret: false,
});

const decisionsOf = (
  available: ReadonlyArray<unknown> | null | undefined,
  fallback: ReadonlyArray<string>,
): ReadonlyArray<Choice> =>
  (available ?? fallback).flatMap((one) => {
    const id = decisionId(one);
    return id === undefined ? [] : [{ id, label: DECISIONS[id] ?? id }];
  });

const decisionId = (one: unknown): string | undefined =>
  typeof one === 'string'
    ? one
    : typeof one === 'object' && one !== null
      ? Object.keys(one)[0]
      : undefined;

const withSession = (
  available: ReadonlyArray<unknown> | null | undefined,
): ReadonlyArray<unknown> | null | undefined => {
  if (available === null || available === undefined) return available;
  const ids = available.map(decisionId);
  const [first, ...rest] = available;
  if (first === undefined) return available;
  return [
    first,
    ...(ids.includes('acceptForSession') ? [] : ['acceptForSession']),
    ...rest.filter((one) => decisionId(one) !== 'cancel'),
    ...(ids.includes('decline') ? [] : ['decline']),
    ...rest.filter((one) => decisionId(one) === 'cancel'),
  ];
};

type Elicitation = Extract<
  ServerRequest,
  { method: 'mcpServer/elicitation/request' }
>['params'];

export const isToolApproval = (params: Elicitation): boolean =>
  params.mode === 'form' &&
  typeof params._meta === 'object' &&
  params._meta !== null &&
  !Array.isArray(params._meta) &&
  params._meta['codex_approval_kind'] === 'mcp_tool_call';

const persists = (meta: unknown, scope: string): boolean => {
  if (typeof meta !== 'object' || meta === null) return false;
  const persist = (meta as Record<string, unknown>)['persist'];
  return Array.isArray(persist) && persist.includes(scope);
};

const approval = (
  request: ServerRequest,
  call: string | undefined,
  title: string,
  detail: string | null | undefined,
  choices: ReadonlyArray<Choice>,
): Question => ({
  type: 'question',
  request: String(request.id),
  ...(call === undefined ? {} : { call }),
  kind: 'approval',
  title: oneLine(title),
  ...(detail === null || detail === undefined ? {} : { detail }),
  items: [decision(choices)],
});

export const questionOf = (request: ServerRequest): Question | undefined => {
  switch (request.method) {
    case 'item/commandExecution/requestApproval': {
      const { params } = request;
      const command = shellCommand(params.command ?? '');
      return approval(
        request,
        params.itemId,
        command === '' ? 'Run a command?' : `Run ${command}?`,
        params.reason,
        decisionsOf(withSession(params.availableDecisions), [
          'accept',
          'acceptForSession',
          'decline',
          'cancel',
        ]),
      );
    }
    case 'item/fileChange/requestApproval':
      return approval(
        request,
        request.params.itemId,
        'Apply these file changes?',
        request.params.reason ?? request.params.grantRoot,
        decisionsOf(undefined, [
          'accept',
          'acceptForSession',
          'decline',
          'cancel',
        ]),
      );
    case 'item/permissions/requestApproval':
      return approval(
        request,
        request.params.itemId,
        'Allow more access?',
        request.params.reason,
        [
          { id: 'accept', label: 'Allow' },
          { id: 'acceptForSession', label: 'Allow for this session' },
          { id: 'decline', label: 'Deny' },
        ],
      );
    case 'item/tool/requestUserInput': {
      const { questions } = request.params;
      const first = questions[0];
      return {
        type: 'question',
        request: String(request.id),
        call: request.params.itemId,
        kind: 'question',
        title: oneLine(
          questions.length === 1 && first !== undefined
            ? first.question
            : questions.map((question) => question.header).join(', '),
        ),
        items: questions.map((question) => ({
          id: question.id,
          header: question.header,
          text: question.question,
          choices: (question.options ?? []).map((option) => ({
            id: option.label,
            label: option.label,
            description: option.description,
          })),
          multiple: false,
          other: question.isOther || (question.options ?? []).length === 0,
          secret: question.isSecret,
        })),
      };
    }
    case 'mcpServer/elicitation/request': {
      const { params } = request;
      if (params.mode === 'url')
        return approval(request, undefined, params.message, params.url, [
          { id: 'accept', label: 'Done' },
          { id: 'decline', label: 'Decline' },
        ]);
      if (params.mode === 'form' && isToolApproval(params))
        return approval(request, undefined, params.message, params.serverName, [
          { id: 'accept', label: 'Allow' },
          ...(persists(params._meta, 'session')
            ? [{ id: 'acceptForSession', label: 'Allow for this session' }]
            : []),
          { id: 'decline', label: 'Deny' },
        ]);
      if (params.mode === 'openai/userVerification')
        return approval(request, undefined, params.title, params.description, [
          { id: 'accept', label: 'Allow' },
          { id: 'decline', label: 'Deny' },
        ]);
      return {
        type: 'question',
        request: String(request.id),
        kind: 'question',
        title: oneLine(params.message),
        detail: params.serverName,
        items: itemsOfForm(params.requestedSchema),
      };
    }
    default:
      return undefined;
  }
};
