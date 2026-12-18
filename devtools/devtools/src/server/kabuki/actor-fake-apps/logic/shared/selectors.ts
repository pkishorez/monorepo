import type { InstanceOf } from '@kestack/kabuki/types';

import type { FakeAppsShape } from './shape.js';

type Model = InstanceOf<typeof FakeAppsShape>['model'];

export const runningAt = ({ running }: Model, folder: string) =>
  running
    .filter(
      ({ app }) => folder === app.folder || folder.startsWith(`${app.folder}/`),
    )
    .sort((one, other) => other.app.folder.length - one.app.folder.length)[0];
