import { View } from '@kestack/kabuki/react';
import {
  AcceptedApps,
  data,
  init,
  PluginsShape,
  updates,
} from './logic/index.ts';
import { Body } from './view/index.ts';

export const Plugins = PluginsShape.build({
  init,
  on: updates,
  data: {
    ...data,
    accepted: AcceptedApps.read(({ model }) => ({ account: model.account })),
  },
});

export const PluginsView = View.make(Plugins, (self) => <Body {...self} />);
