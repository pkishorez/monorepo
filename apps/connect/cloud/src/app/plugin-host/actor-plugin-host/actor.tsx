import { View } from '@kestack/kabuki/react';
import { readSaved } from '../../logic/shared/index.ts';
import { init, PluginHostShape, updates, workers } from './logic/index.ts';
import { Body, NestedBody } from './view/index.ts';

export const PluginHost = PluginHostShape.build({
  init,
  on: updates,
  workers,
  data: { saved: readSaved },
});

export const PluginHostView = View.make(PluginHost, (self) => (
  <Body {...self} />
));

export const PluginHostNestedView = View.make(PluginHost, (self) => (
  <NestedBody {...self} />
));
