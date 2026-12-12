import type { Entry, Message, Part } from '../index.ts';

const partShape = (part: Part): string => {
  switch (part.type) {
    case 'tool':
      return `tool:${part.kind}`;
    case 'question':
      return `question:${part.kind}`;
    case 'chunk':
      return `chunk:${part.channel}`;
    case 'end':
      return `end:${part.status}`;
    default:
      return part.type;
  }
};

export const shape = (
  messages: ReadonlyArray<Message>,
): ReadonlyArray<string> =>
  messages.map(
    (message) =>
      `${message.role}${message.agent === null ? '' : '@'} ${message.parts.map(partShape).join(' ')}`,
  );

export const entriesOf = <R>(
  records: ReadonlyArray<R>,
): ReadonlyArray<Entry<R>> =>
  records.map((record, index) => ({ id: `r${index}`, at: index, record }));

export const partsOf = <T extends Part['type']>(
  messages: ReadonlyArray<Message>,
  type: T,
): ReadonlyArray<Extract<Part, { readonly type: T }>> =>
  messages.flatMap((message) =>
    message.parts.filter(
      (part): part is Extract<Part, { readonly type: T }> => part.type === type,
    ),
  );
