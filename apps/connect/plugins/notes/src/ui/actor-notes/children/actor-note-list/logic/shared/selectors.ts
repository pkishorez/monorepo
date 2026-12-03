import type { InstanceOf } from '@kestack/kabuki/types';
import type { NoteListShape } from './shape.ts';

type Data = InstanceOf<typeof NoteListShape>;

export const shownOf = ({ model, props }: Data) => {
  const words = model.query.toLowerCase().split(/\s+/).filter(Boolean);
  return props.notes.filter((note) =>
    words.every((word) =>
      `${note.title}\n${note.body}`.toLowerCase().includes(word),
    ),
  );
};

export const nowOf = ({ data, props }: Data) =>
  Math.max(data.now.value, props.now);

export const excerptOf = (body: string) =>
  body
    .replace(/[#*_>`-]/g, '')
    .replace(/\s+/g, ' ')
    .trim()
    .slice(0, 140);

export const agoOf = (at: number, now: number) => {
  const minutes = Math.round((now - at) / 60_000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  return new Date(at).toLocaleDateString(undefined, {
    month: 'short',
    day: 'numeric',
  });
};
