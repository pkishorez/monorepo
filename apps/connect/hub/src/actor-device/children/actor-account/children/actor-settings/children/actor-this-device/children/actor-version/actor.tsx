import { View } from '@kestack/kabuki/react';
import { init, updates, VersionShape, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Version = VersionShape.build({
  init,
  on: updates,
  workers,
});

export const VersionView = View.make(Version, (self) => <Body {...self} />);
