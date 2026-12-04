import type { InstanceOf } from '@kestack/kabuki/types';
import type { StudioShape } from './shape.ts';

type Held = InstanceOf<typeof StudioShape>;

export const queueOf = ({ data }: Held) => data.queue.value;

export const clipsOf = ({ data }: Held) => data.clips.value;

export const clipOf = (key: string) => {
  const at = key.lastIndexOf('/');
  return { id: key.slice(0, at), n: Number(key.slice(at + 1)) };
};
