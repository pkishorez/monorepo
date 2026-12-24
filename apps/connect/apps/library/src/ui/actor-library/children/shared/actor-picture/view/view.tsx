import type { ViewPropsOf } from '@kestack/kabuki/react/types';
import type { PictureShape } from '../shape.ts';

export function Body({
  root,
  src,
}: Pick<ViewPropsOf<typeof PictureShape>, 'root'> & {
  readonly src: string | null;
}) {
  return (
    <span {...root} className="block size-full">
      {src !== null && (
        <img
          src={src}
          alt=""
          draggable={false}
          decoding="async"
          className="size-full object-cover"
        />
      )}
    </span>
  );
}
