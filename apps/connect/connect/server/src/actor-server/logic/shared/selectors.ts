import type { InstanceOf } from '@kestack/kabuki/types';
import type { ServerShape } from './shape.ts';

export const metOf = ({
  cloud,
  launcher,
}: Pick<InstanceOf<typeof ServerShape>['model'], 'cloud' | 'launcher'>) =>
  [cloud, launcher].filter((part) => part !== null);
