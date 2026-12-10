import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { Mcp, McpView } from './children/actor-mcp/index.ts';
import { Plugins, PluginsView } from './children/actor-plugins/index.ts';
import {
  ThisDevice,
  ThisDeviceView,
} from './children/actor-this-device/index.ts';
import { init, SettingsShape, updates } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Settings = SettingsShape.build({
  init,
  on: updates,
  children: {
    plugins: Actor.child(Plugins, {
      input: ({ model }) => ({ account: model.account }),
      props: ({ props }) => ({
        computers: props.computers,
        plugins: props.plugins,
      }),
    }),
    mcp: Actor.child(Mcp, {
      while: ({ model }) => model.mcpShown,
      input: ({ model }) => ({ account: model.account }),
    }),
    thisDevice: Actor.child(ThisDevice, {
      props: ({ props }) => ({
        active: props.active,
        others: props.others,
        computers: props.computers,
        plugins: props.plugins,
      }),
    }),
  },
});

export const SettingsView = View.make(Settings, (self) => (
  <Body
    {...self}
    plugins={<PluginsView instance={self.children.plugins} />}
    mcp={
      self.children.mcp === undefined ? null : (
        <McpView instance={self.children.mcp} />
      )
    }
    thisDevice={<ThisDeviceView instance={self.children.thisDevice} />}
  />
));
