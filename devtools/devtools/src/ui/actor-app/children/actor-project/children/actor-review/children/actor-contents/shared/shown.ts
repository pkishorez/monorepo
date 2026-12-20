import type { InstanceOf } from '@kestack/kabuki/types';
import type { ContentsShape } from '../shape.js';

type Seen = Pick<InstanceOf<typeof ContentsShape>, 'data'>;

const sizeOf = (bytes: number) =>
  bytes < 1024 * 1024
    ? `${Math.ceil(bytes / 1024)} KB`
    : `${(bytes / 1024 / 1024).toFixed(1)} MB`;

export const shownOf = ({ data }: Seen) => {
  const read = data.contents.value;
  if (read._tag === 'Pending') return { _tag: 'Loading' } as const;
  if (read._tag === 'Failure' && read.value === null)
    return { _tag: 'Notice', text: read.error.message } as const;
  const contents = read.value;
  if (contents === null) return { _tag: 'Loading' } as const;
  return contents._tag === 'Text'
    ? ({ _tag: 'Text', text: contents.text } as const)
    : ({
        _tag: 'Notice',
        text:
          contents._tag === 'Binary'
            ? `A binary file of ${sizeOf(contents.size)}; it isn’t shown.`
            : `${sizeOf(contents.size)}, over the megabyte shown here.`,
      } as const);
};
