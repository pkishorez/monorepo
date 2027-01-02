import type { InstanceOf } from '@kestack/kabuki/types';
import type { ModelPickerShape } from '../shape.ts';

export const appsOnLine = ({
  apps,
  without,
}: Pick<InstanceOf<typeof ModelPickerShape>['props'], 'apps' | 'without'>) => {
  const on = apps.filter(({ id }) => !without.includes(id)).length;
  if (on === apps.length) return 'All';
  return on === 0 ? 'None' : `${on} of ${apps.length}`;
};
