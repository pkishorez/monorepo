import type { Entry, Image, Message } from '@kestack/ai-toolkit/projection';

export type OwnRecord =
  | {
      readonly type: 'prompt';
      readonly text: string;
      readonly images: ReadonlyArray<Image>;
    }
  | { readonly type: 'error'; readonly message: string }
  | { readonly type: 'notice'; readonly text: string };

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
              text: record.text,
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
    default:
      return [];
  }
};

export const projectOwn = (
  entries: ReadonlyArray<Entry<OwnRecord>>,
): ReadonlyArray<Message> => entries.flatMap(messageOf);
