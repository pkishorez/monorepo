import { Stream } from 'effect';
import { agent } from '@kestack/ai-toolkit/projection';
import type { ChatEvent } from '@kestack/connect-plugin-contract/shared';

export const TURN_ENDS = new Set<ChatEvent['_tag']>(['Ended', 'Failed']);

export const endsAfter =
  (ends: number | null) =>
  <E, R>(
    events: Stream.Stream<ChatEvent, E, R>,
  ): Stream.Stream<ChatEvent, E, R> => {
    if (ends === null) return events;
    let left = ends;
    return events.pipe(
      Stream.takeUntil((event) => TURN_ENDS.has(event._tag) && --left <= 0),
    );
  };

const isObject = (value: unknown): value is Record<string, unknown> =>
  typeof value === 'object' && value !== null && !Array.isArray(value);

export interface Row {
  readonly id: string;
  readonly at: number;
  readonly kind: string;
  readonly data: string;
}

const actionOf = (part: Record<string, unknown>) =>
  part['kind'] === 'mcp' && typeof part['tool'] === 'string'
    ? part['tool']
    : null;

export const projector = () => {
  const titles = new Map<string, { title: string; action: string | null }>();
  return (row: Row): ReadonlyArray<ChatEvent> => {
    let data: unknown;
    try {
      data = JSON.parse(row.data);
    } catch {
      return [];
    }
    if (row.kind === 'chat') return isObject(data) ? [data as ChatEvent] : [];
    if (row.kind !== 'agent' || !isObject(data)) return [];
    const message = agent.project({
      id: row.id,
      entry: data as Parameters<typeof agent.project>[0]['entry'],
    });
    if (message === undefined || message.agent !== null) return [];
    return message.parts.flatMap((part): ReadonlyArray<ChatEvent> => {
      const shown = part as Record<string, unknown>;
      switch (part.type) {
        case 'chunk':
          return [
            {
              _tag: 'Text',
              block: part.stream ?? row.id,
              channel: part.channel,
              offset: part.offset ?? 0,
              text: part.text,
              at: row.at,
            },
          ];
        case 'tool': {
          const named = { title: part.title, action: actionOf(shown) };
          titles.set(part.id, named);
          return [
            {
              _tag: 'ToolUse',
              call: part.id,
              ...named,
              state: 'running',
              at: row.at,
            },
          ];
        }
        case 'result': {
          const named = titles.get(part.call) ?? { title: '', action: null };
          return [
            {
              _tag: 'ToolUse',
              call: part.call,
              ...named,
              state: part.error ? 'failed' : 'done',
              at: row.at,
            },
          ];
        }
        default:
          return [];
      }
    });
  };
};
