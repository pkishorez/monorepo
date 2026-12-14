import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Version, VersionView } from './children/actor-version/index.ts';
import { data, init, ThisDeviceShape, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const ThisDevice = ThisDeviceShape.build({
  init,
  on: updates,
  data,
  children: { version: Actor.child(Version, {}) },
});

export const ThisDeviceView = View.make(ThisDevice, (self) => (
  <Body {...self} version={<VersionView instance={self.children.version} />} />
));
