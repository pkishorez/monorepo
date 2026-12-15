import { View } from '@kestack/kabuki/react';

import { ReadShots, keeping } from '../../../../../replica/index.js';
import { ShotsShape, init, updates, workers } from './logic/index.js';
import { Body } from './view/index.js';

export const Shots = ShotsShape.build({
  init,
  on: updates,
  workers,
  data: {
    looked: keeping(ReadShots, ({ model: { root, branch, path } }) => ({
      root,
      branch,
      path,
    })),
  },
});

export const ShotsView = View.make(Shots, (self) => <Body {...self} />);
