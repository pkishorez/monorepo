import type {
  Event,
  FormCreated,
  Out,
  PermissionAsked,
  Request,
} from '../../../harness/opencode/contract/index.ts';
import {
  isObject,
  oneLine,
  str,
  type Choice,
  type Context,
  type Entry,
  type Item,
  type Projected,
  type Question,
} from '../../shared/index.ts';
import { resultOf, toolOf } from './tools.ts';

type Field = FormCreated['data']['form']['fields'][number];

export const DECISIONS: ReadonlyArray<Choice> = [
  { id: 'allow', label: 'Allow' },
  { id: 'always', label: 'Allow for this session' },
  { id: 'deny', label: 'Deny' },
];

export const blockOf = (
  data: { readonly assistantMessageID: string; readonly ordinal: number },
  channel: 'text' | 'reasoning',
): string =>
  channel === 'text'
    ? `${data.assistantMessageID}:${data.ordinal}`
    : `${data.assistantMessageID}:reasoning:${data.ordinal}`;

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

const chunk = (
  channel: 'text' | 'reasoning',
  stream: string,
  text: string,
): Projected => ({
  agent: null,
  role: 'assistant',
  parts: [{ type: 'chunk', channel, text, stream }],
});

const whole = (
  channel: 'text' | 'reasoning',
  stream: string,
  text: string,
): Projected | undefined =>
  text.trim() === ''
    ? undefined
    : {
        agent: null,
        role: 'assistant',
        parts: [{ type: channel, text, stream }],
      };

const recordOf = (record: Event, limit: number): Projected | undefined => {
  switch (record.type) {
    case 'session.text.delta':
      return chunk('text', blockOf(record.data, 'text'), record.data.delta);
    case 'session.text.ended':
      return whole('text', blockOf(record.data, 'text'), record.data.text);
    case 'session.reasoning.delta':
      return chunk(
        'reasoning',
        blockOf(record.data, 'reasoning'),
        record.data.delta,
      );
    case 'session.reasoning.ended':
      return whole(
        'reasoning',
        blockOf(record.data, 'reasoning'),
        record.data.text,
      );
    case 'session.tool.called':
      return {
        agent: null,
        role: 'assistant',
        parts: [toolOf(record.data.id, record.data.input)],
      };
    case 'session.tool.success':
      return {
        agent: null,
        role: 'tool',
        parts: [
          resultOf(record.data.id, record.data.content, undefined, limit),
        ],
      };
    case 'session.tool.failed':
      return {
        agent: null,
        role: 'tool',
        parts: [
          resultOf(
            record.data.id,
            record.data.content,
            record.data.error.message,
            limit,
          ),
        ],
      };
    case 'session.step.ended': {
      const tokens = record.data.tokens;
      if (tokens === undefined) return undefined;
      return {
        agent: null,
        role: 'system',
        parts: [
          {
            type: 'context',
            used: tokens.input + tokens.cache.read + tokens.cache.write,
          },
        ],
      };
    }
    case 'session.retry.scheduled':
      return {
        agent: null,
        role: 'system',
        parts: [
          {
            type: 'error',
            message: `${record.data.error.message} (retrying)`,
          },
        ],
      };
    case 'session.compaction.ended':
      return {
        agent: null,
        role: 'system',
        parts: [{ type: 'notice', text: 'Context compacted' }],
      };
    default:
      return undefined;
  }
};

const promptOf = (message: unknown): Projected => {
  const payload = isObject(message) ? message['payload'] : undefined;
  const text = isObject(payload) ? str(payload['text']) : undefined;
  return {
    agent: null,
    role: 'user',
    parts: [{ type: 'prompt', text: text ?? '', images: [], steered: true }],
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
    case 'Requested': {
      const question = questionOf(out.request);
      return question === undefined
        ? undefined
        : { agent: null, role: 'assistant', parts: [question] };
    }
    case 'Steered':
      return promptOf(out.message);
    case 'Ended':
      return {
        agent: null,
        role: 'system',
        parts: [
          {
            type: 'end',
            status: out.status,
            ...(out.error === undefined ? {} : { error: out.error }),
          },
        ],
      };
    default:
      return undefined;
  }
};
