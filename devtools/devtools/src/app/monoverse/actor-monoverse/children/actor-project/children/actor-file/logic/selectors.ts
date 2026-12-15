import type { InstanceOf } from '@kestack/kabuki/types';

import type { FileShape } from './shared/index.js';

export const fileArgs = ({
  model,
  props,
}: Pick<InstanceOf<typeof FileShape>, 'model' | 'props'>) =>
  props.changes && props.looking
    ? null
    : {
        root: model.root,
        branch: props.branch,
        path: props.path,
        since: props.since,
      };
