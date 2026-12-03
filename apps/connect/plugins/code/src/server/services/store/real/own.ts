import type { Entry, Message } from '@kestack/ai-toolkit/projection';
import type { AttachedFile, OwnRecord } from '../contract/index.ts';

const INTERRUPTED =
  'Cut off: Code stopped on this Computer while the turn ran.';

const withFiles = (text: string, files: ReadonlyArray<AttachedFile>) =>
  [text, ...files.map(({ name }) => `Attached file: ${name}`)].join('\n');

const messageOf = ({
  id,
  at,
  record,
}: Entry<OwnRecord>): ReadonlyArray<Message> => {
  const base = { id, at, agent: null };
  switch (record.type) {
    case 'prompt':
      return [
        {
          ...base,
          role: 'user',
          parts: [
            {
              type: 'prompt',
              text: withFiles(record.text, record.files ?? []),
              images: record.images,
              steered: false,
            },
          ],
        },
      ];
    case 'error':
      return [
        {
          ...base,
          role: 'system',
          parts: [{ type: 'error', message: record.message }],
        },
      ];
    case 'notice':
      return [
        {
          ...base,
          role: 'system',
          parts: [{ type: 'notice', text: record.text }],
        },
      ];
    case 'aside':
      return [
        {
          ...base,
          role: 'user',
          parts: [
            {
              type: 'aside',
              question: record.question,
              answer: record.answer,
              ...(record.error === undefined ? {} : { error: record.error }),
            },
          ],
        },
      ];
    case 'interrupted':
      return [
        {
          ...base,
          role: 'system',
          parts: [{ type: 'end', status: 'failed', error: INTERRUPTED }],
        },
      ];
    default:
      return [];
  }
};

export const projectOwn = (
  entries: ReadonlyArray<Entry<OwnRecord>>,
): ReadonlyArray<Message> => entries.flatMap(messageOf);
