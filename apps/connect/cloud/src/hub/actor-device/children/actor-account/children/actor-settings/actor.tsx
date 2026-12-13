import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import {
  ComputerList,
  ComputerListView,
} from './children/actor-computer-list/index.ts';
import { Plugins, PluginsView } from './children/actor-plugins/index.ts';
import {
  ThisDevice,
  ThisDeviceView,
} from './children/actor-this-device/index.ts';
import { init, SettingsShape, updates, workers } from './logic/index.ts';
import { Body } from './view/index.ts';

export const Settings = SettingsShape.build({
  init,
  on: updates,
  workers,
  children: {
    computerList: Actor.child(ComputerList, {
      input: ({ model }) => ({ account: model.account }),
      props: ({ props }) => ({
        computers: props.computers,
        plugins: props.plugins,
      }),
    }),
    plugins: Actor.child(Plugins, {
      input: ({ model }) => ({ account: model.account }),
      props: ({ props }) => ({
        computers: props.computers,
        plugins: props.plugins,
      }),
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
    computerList={<ComputerListView instance={self.children.computerList} />}
    plugins={<PluginsView instance={self.children.plugins} />}
    thisDevice={<ThisDeviceView instance={self.children.thisDevice} />}
  />
));
