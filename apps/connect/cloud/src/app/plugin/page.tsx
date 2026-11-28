import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { PluginPage } from '../logic/shared/index.ts';
import { Plugin, PluginView } from './actor-plugin/index.ts';

export const PluginPageLive = PluginPage.build({
  children: {
    plugin: Actor.child(Plugin, {
      each: ({ props }) => [props.params.name],
      input: (_, name) => ({ plugin: name }),
    }),
  },
});

export const PluginPageView = View.make(PluginPageLive, ({ children }) => (
  <>
    {children.plugin.map((plugin) => (
      <PluginView key={plugin.key} instance={plugin} />
    ))}
  </>
));
