import type { Entry, Image, Message } from '@kestack/ai-toolkit/projection';

export interface AttachedFile {
  readonly name: string;
  readonly type: string;
  readonly path: string;
}

export type OwnRecord =
  | {
      readonly type: 'prompt';
      readonly text: string;
      readonly images: ReadonlyArray<Image>;
      readonly files?: ReadonlyArray<AttachedFile>;
      readonly resumed?: true;
    }
  | { readonly type: 'error'; readonly message: string }
  | { readonly type: 'notice'; readonly text: string }
  | {
      readonly type: 'aside';
      readonly question: string;
      readonly answer: string;
      readonly error?: string;
    }
  | { readonly type: 'interrupted' };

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
