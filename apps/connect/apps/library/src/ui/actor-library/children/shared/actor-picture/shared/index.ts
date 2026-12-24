import type { InstanceOf } from '@kestack/kabuki/types';
import type { PictureShape } from '../shape.ts';

export const pictureSource = ({
  data: { picture },
}: Pick<InstanceOf<typeof PictureShape>, 'data'>) =>
  picture.value._tag === 'Pending' ? null : (picture.value.value?.src ?? null);
