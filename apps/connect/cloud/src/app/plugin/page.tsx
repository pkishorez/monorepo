import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { PluginPage } from '../logic/shared/index.ts';
import { Plugin, PluginView } from './actor-plugin/index.ts';

export const PluginPageLive = PluginPage.build({
  children: {
    plugin: Actor.child(Plugin, {
      key: ({ props }) => props.params.plugin,
      input: ({ props }) => ({ plugin: props.params.plugin }),
      props: ({ props }) => ({ pick: props.query.i ?? null }),
    }),
  },
});

export const PluginPageView = View.make(PluginPageLive, ({ children }) => (
  <PluginView instance={children.plugin} />
));
