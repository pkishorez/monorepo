import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { PluginPage } from '../logic/shared/index.ts';
import {
  PluginHost,
  PluginHostNestedView,
  PluginHostView,
} from './actor-plugin-host/index.ts';

export const PluginPageLive = PluginPage.build({
  children: {
    host: Actor.child(PluginHost, {
      key: ({ props }) => `${props.query.on ?? ''}/${props.params.plugin}`,
      input: ({ props }) => ({
        plugin: props.params.plugin,
        computer: props.query.on ?? null,
      }),
      props: ({ props }) => ({ at: props.query.at ?? '/' }),
    }),
  },
});

export const PluginPageView = View.make(PluginPageLive, ({ children }) => (
  <PluginHostView instance={children.host} />
));

export const PluginNestedView = View.make(PluginPageLive, ({ children }) => (
  <PluginHostNestedView instance={children.host} />
));
