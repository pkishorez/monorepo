import type { InstanceOf } from '@kestack/kabuki/types';
import type { ComputerShape } from '../shape.ts';

export const foldersAdded = ({
  computer,
}: Pick<InstanceOf<typeof ComputerShape>['props'], 'computer'>) =>
  computer.apps.flatMap(({ state, local }) =>
    state === 'Running' && local !== null ? [local.folder] : [],
  );
