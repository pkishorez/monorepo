import { View } from '@kestack/kabuki/react';
import { Accepted } from '../../../../logic/shared/index.ts';
import { data, init, PluginsShape, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Plugins = PluginsShape.build({
  init,
  on: updates,
  data: {
    ...data,
    accepted: Accepted.follow(({ model }) => ({ account: model.account })),
  },
});

export const PluginsView = View.make(Plugins, (self) => <Body {...self} />);
