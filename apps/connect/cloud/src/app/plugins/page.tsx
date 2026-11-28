import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { PluginsPage } from '../logic/shared/index.ts';
import { Plugins, PluginsView } from './actor-plugins/index.ts';

export const PluginsPageLive = PluginsPage.build({
  children: { plugins: Actor.child(Plugins) },
});

export const PluginsPageView = View.make(PluginsPageLive, ({ children }) => (
  <PluginsView instance={children.plugins} />
));
