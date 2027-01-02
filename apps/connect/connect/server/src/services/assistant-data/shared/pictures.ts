import type { Message } from '@kestack/ai-toolkit/projection';

const REFERENCE = /^picture:(\d+)\/(\d+)$/;

type Part = Message['parts'][number];

type Pictures = NonNullable<Extract<Part, { type: 'result' }>['images']>;

const picturesIn = (part: Part): Pictures =>
  part.type === 'prompt' || part.type === 'result' ? (part.images ?? []) : [];

export const splitReference = (reference: string) => {
  const [, messageId = null, place = '0'] = REFERENCE.exec(reference) ?? [];
  return { messageId, place: Number(place) };
};

export const pictureAt = ({ parts }: Message, place: number) => {
  const { data, mediaType = 'image/png' } =
    parts.flatMap(picturesIn)[place] ?? {};
  return data === undefined ? null : { mediaType, data };
};

export const withReferences = (message: Message): Message => {
  let place = 0;
  const referred = (part: Part) =>
    picturesIn(part).map((picture) => {
      const path = `picture:${message.id}/${place++}`;
      if (picture.data === undefined) return picture;
      const { data: _, ...rest } = picture;
      return { ...rest, path };
    });
  return {
    ...message,
    parts: message.parts.map((part) =>
      (part.type === 'prompt' || part.type === 'result') &&
      part.images !== undefined
        ? { ...part, images: referred(part) }
        : part,
    ),
  };
};
