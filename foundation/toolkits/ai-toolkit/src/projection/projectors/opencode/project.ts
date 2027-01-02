import type {
  Event,
  FormCreated,
  PermissionAsked,
  Request,
} from '../../../harness/opencode/contract/index.ts';
import {
  field,
  isObject,
  oneLine,
  optional,
  str,
  type Choice,
  type Context,
  type Item,
  type Part,
  type Projected,
  type Question,
} from '../../shared/index.ts';
import { imagesOf, namedOf, resultOf, toolOf } from './tools.ts';

type Field = FormCreated['data']['form']['fields'][number];

export const DECISIONS: ReadonlyArray<Choice> = [
  { id: 'allow', label: 'Allow' },
  { id: 'always', label: 'Allow for this session' },
  { id: 'deny', label: 'Deny' },
];

const titleOf = (permission: PermissionAsked['data']): string => {
  const resources = permission.resources.join(', ');
  if (permission.action === 'shell')
    return resources === '' ? 'Run a command?' : `Run ${resources}?`;
  if (permission.action === 'external_directory')
    return `Reach outside the folder: ${resources}?`;
  return resources === ''
    ? `Allow ${permission.action}?`
    : `Allow ${permission.action} on ${resources}?`;
};

const permissionOf = (permission: PermissionAsked['data']): Question => {
  const source = permission.source;
  const call =
    isObject(source) && source['type'] === 'tool'
      ? str(source['id'])
      : undefined;
  const save = permission.save ?? [];
  return {
    type: 'question',
    request: permission.id,
    ...(call === undefined ? {} : { call }),
    kind: 'approval',
    title: oneLine(titleOf(permission)),
    ...(save.length === 0
      ? {}
      : {
          detail: `For this session: ${permission.action} ${save.join(', ')}`,
        }),
    items: [
      {
        id: 'decision',
        text: 'Allow this?',
        choices: DECISIONS,
        multiple: false,
        other: false,
        secret: false,
      },
    ],
  };
};

const optionsOf = (field: Field): ReadonlyArray<Choice> =>
  'options' in field && Array.isArray(field.options)
    ? field.options.map((option) => ({
        id: option.value,
        label: option.label,
        ...(option.description === undefined
          ? {}
          : { description: option.description }),
      }))
    : [];

const itemOf = (field: Field): Item => {
  const text = field.title ?? field.description ?? field.key;
  const base = { id: field.key, text, secret: false };
  switch (field.type) {
    case 'boolean':
      return {
        ...base,
        choices: [
          { id: 'true', label: 'Yes' },
          { id: 'false', label: 'No' },
        ],
        multiple: false,
        other: false,
      };
    case 'multiselect':
      return {
        ...base,
        choices: optionsOf(field),
        multiple: true,
        other: field.custom === true,
      };
    case 'external':
      return {
        ...base,
        header: field.url,
        choices: [{ id: 'done', label: 'Done' }],
        multiple: false,
        other: false,
      };
    case 'string': {
      const choices = optionsOf(field);
      return {
        ...base,
        choices,
        multiple: false,
        other: choices.length === 0 || field.custom === true,
      };
    }
    default:
      return { ...base, choices: [], multiple: false, other: true };
  }
};

const formOf = (form: FormCreated['data']['form']): Question => {
  const metadata = isObject(form.metadata) ? form.metadata : {};
  const message = str(metadata['message']);
  return {
    type: 'question',
    request: form.id,
    kind: 'question',
    title: oneLine(message ?? form.title),
    ...(message === undefined ? {} : { detail: form.title }),
    items: form.fields
      .filter((field) => !('hidden' in field && field.hidden === true))
      .map(itemOf),
  };
};

export const questionOf = (request: Request): Question | undefined =>
  request.type === 'permission.asked'
    ? permissionOf(request.data)
    : formOf(request.data.form);

export const raw = (
  record: Event,
  { session, limit }: Context,
): Projected | undefined => {
  const from = field(record.data, 'sessionID');
  const agent = from === undefined || from === session ? null : from;
  const one = (part: Part): Projected => ({ agent, parts: [part] });
  switch (record.type) {
    case 'session.created': {
      const parent = record.data.parentID;
      return agent === null || parent === undefined
        ? undefined
        : {
            agent: parent === session ? null : parent,
            parts: [
              {
                type: 'agent',
                id: agent,
                ...optional('title', str(record.data.title)),
                ...optional('agentType', str(record.data.agent)),
              },
            ],
          };
    }
    case 'session.execution.started':
      return agent === null ? undefined : one({ type: 'start', by: 'agent' });
    case 'session.inbox.enqueued': {
      const { item } = record.data;
      return agent === null || item.type !== 'user'
        ? undefined
        : one({
            type: 'prompt',
            text: item.payload.text,
            images: imagesOf(item.payload.files),
            steered: false,
          });
    }
    case 'session.tool.input.started':
      return one(namedOf(record.data.id, record.data.name));
    case 'session.tool.called':
      return one(toolOf(record.data.id, record.data.input));
    case 'session.tool.progress': {
      const child = str(record.data.metadata['sessionID']);
      return child === undefined
        ? undefined
        : one({ type: 'agent', id: child, call: record.data.id });
    }
    case 'session.tool.success':
      return one(
        resultOf(record.data.id, record.data.content, undefined, limit),
      );
    case 'session.tool.failed':
      return one(
        resultOf(
          record.data.id,
          record.data.content,
          record.data.error.message,
          limit,
        ),
      );
    case 'session.step.ended': {
      const tokens = record.data.tokens;
      if (tokens === undefined) return undefined;
      const { input, output, cache } = tokens;
      return {
        agent,
        parts: [
          {
            type: 'usage',
            usage: {
              input,
              output,
              cacheRead: cache.read,
              cacheWrite: cache.write,
            },
          },
          { type: 'context', used: input + cache.read + cache.write },
        ],
      };
    }
    case 'session.execution.succeeded':
      return agent === null
        ? undefined
        : one({ type: 'end', status: 'completed' });
    case 'session.execution.interrupted':
      return agent === null
        ? undefined
        : one({ type: 'end', status: 'cancelled' });
    case 'session.execution.failed':
      return agent === null
        ? undefined
        : one({
            type: 'end',
            status: 'failed',
            error: record.data.error.message,
          });
    case 'session.retry.scheduled':
      return one({
        type: 'error',
        message: `${record.data.error.message} (retrying)`,
      });
    case 'session.compaction.ended':
      return one({ type: 'notice', text: 'Context compacted' });
    default:
      return undefined;
  }
};

export const promptOf = (message: unknown): Part => {
  const payload = isObject(message) ? message['payload'] : undefined;
  const text = isObject(payload) ? str(payload['text']) : undefined;
  return {
    type: 'prompt',
    text: text ?? '',
    images: imagesOf(isObject(payload) ? payload['files'] : undefined),
    steered: true,
  };
};
