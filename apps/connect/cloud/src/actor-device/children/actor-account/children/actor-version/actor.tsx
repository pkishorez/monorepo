import { View } from '@kestack/kabuki/react';
import {
  init,
  seenUpdates,
  updates,
  VersionShape,
  workers,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Version = VersionShape.build({
  init,
  on: updates,
  workers,
  states: {
    Seen: { on: seenUpdates },
  },
});

export const VersionView = View.make(Version, (self) => <Body {...self} />);
