import type { InstanceOf } from '@kestack/kabuki/types';
import type { LocalAppsShape } from '../shape.ts';

export const foldersAdded = ({
  computer,
}: Pick<InstanceOf<typeof LocalAppsShape>['props'], 'computer'>) =>
  computer.apps.flatMap(({ state, local }) =>
    local === null
      ? []
      : [{ folder: local.folder, isRunning: state === 'Running' }],
  );
