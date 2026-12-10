import {
  isObject,
  json,
  LIMIT,
  num,
  str,
  type Image,
  type Item,
  type Message,
  type Part,
  type Projected,
  type Projector,
  type Reply,
} from '../shared/index.ts';
import { antigravity } from './antigravity/index.ts';
import { claude } from './claude/index.ts';
import { codex } from './codex/index.ts';
import { opencode } from './opencode/index.ts';

export interface Stored {
  readonly id: string;
  readonly entry: {
    readonly harness: string;
    readonly session: string;
    readonly at: number;
    readonly event: { readonly _tag: string };
  };
}

export interface Options {
  readonly limit?: number;
}

type Any = Projector<{ readonly _tag: string }, unknown, unknown>;

const PROJECTORS: Readonly<Record<string, Any>> = {
  claude: claude as unknown as Any,
  codex: codex as unknown as Any,
  antigravity: antigravity as unknown as Any,
  opencode: opencode as unknown as Any,
};

const NOT_TEXT = new Set<Part['type']>(['text', 'reasoning']);

const imagesOf = (value: unknown): ReadonlyArray<Image> =>
  Array.isArray(value)
    ? value.flatMap((image) => {
        const mediaType = isObject(image) ? str(image['mediaType']) : undefined;
        const data = isObject(image) ? str(image['data']) : undefined;
        return data === undefined
          ? []
          : [{ data, ...(mediaType === undefined ? {} : { mediaType }) }];
      })
    : [];

const unknownOf = (event: unknown): Projected => ({
  agent: null,
  role: 'system',
  parts: [{ type: 'unknown', data: json(event) }],
});

const native = (
  stored: Stored,
  out: { readonly _tag: string },
  limit: number,
): Projected | undefined => {
  const projector = PROJECTORS[stored.entry.harness];
  if (projector === undefined) return undefined;
  return projector.one(
    { id: stored.id, at: stored.entry.at, record: out },
    { session: stored.entry.session, limit },
  );
};

const one = (stored: Stored, limit: number): Projected | undefined => {
  const event = stored.entry.event as { readonly [key: string]: unknown };
  switch (event['_tag']) {
    case 'Started':
    case 'Queued':
      return undefined;
    case 'Prompted':
      return {
        agent: null,
        role: 'user',
        parts: [
          {
            type: 'prompt',
            text: str(event['prompt']) ?? '',
            images: imagesOf(event['images']),
            steered: false,
          },
        ],
      };
    case 'Text': {
      const channel = event['channel'] === 'reasoning' ? 'reasoning' : 'text';
      const block = str(event['block']);
      const offset = num(event['offset']);
      return {
        agent: str(event['agent']) ?? null,
        role: 'assistant',
        parts: [
          {
            type: 'chunk',
            channel,
            text: typeof event['text'] === 'string' ? event['text'] : '',
            ...(block === undefined ? {} : { stream: block }),
            ...(offset === undefined ? {} : { offset }),
          },
        ],
      };
    }
    case 'Record': {
      const projected = native(
        stored,
        { _tag: 'Record', record: event['record'] } as {
          readonly _tag: string;
        },
        limit,
      );
      if (projected === undefined) return undefined;
      return {
        ...projected,
        parts: projected.parts.filter((part) => !NOT_TEXT.has(part.type)),
      };
    }
    case 'Requested': {
      const request = event['request'];
      if (!isObject(request)) return unknownOf(event);
      const detail = str(request['detail']);
      const call = str(request['call']);
      return {
        agent: null,
        role: 'assistant',
        parts: [
          {
            type: 'question',
            request: str(request['id']) ?? '',
            kind: request['kind'] === 'question' ? 'question' : 'approval',
            title: str(request['title']) ?? 'The agent asks',
            items: Array.isArray(request['items'])
              ? (request['items'] as ReadonlyArray<Item>)
              : [],
            ...(detail === undefined ? {} : { detail }),
            ...(call === undefined ? {} : { call }),
          },
        ],
      };
    }
    case 'Answered':
      return {
        agent: null,
        role: 'user',
        parts: [
          {
            type: 'answered',
            request: str(event['request']) ?? '',
            reply: (event['reply'] ?? null) as Reply,
          },
        ],
      };
    case 'Expired':
      return {
        agent: null,
        role: 'system',
        parts: [{ type: 'expired', request: str(event['request']) ?? '' }],
      };
    case 'Steered':
      return native(
        stored,
        { _tag: 'Steered', message: event['message'] } as {
          readonly _tag: string;
        },
        limit,
      );
    case 'Drift':
      return {
        agent: null,
        role: 'system',
        parts: [
          {
            type: 'notice',
            text: `The streamed text of ${str(event['block']) ?? 'a block'} does not match its whole text`,
          },
        ],
      };
    case 'Ended': {
      const nativeEnd = event['native'];
      const projected = isObject(nativeEnd)
        ? native(
            stored,
            { ...nativeEnd, _tag: 'Ended' } as { readonly _tag: string },
            limit,
          )
        : undefined;
      if (projected !== undefined) return projected;
      const status = event['status'];
      const error = str(event['error']);
      return {
        agent: null,
        role: 'system',
        parts: [
          {
            type: 'end',
            status:
              status === 'completed' || status === 'cancelled'
                ? status
                : 'failed',
            ...(error === undefined ? {} : { error }),
          },
        ],
      };
    }
    default:
      return unknownOf(event);
  }
};

const project = (
  stored: Stored,
  options: Options = {},
): Message | undefined => {
  const projected = one(stored, options.limit ?? LIMIT);
  if (projected === undefined || projected.parts.length === 0) return undefined;
  return { id: stored.id, at: stored.entry.at, ...projected };
};

export const agent = { project };
