import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { CodePlugin } from '@kestack/connect-plugin-code/api';
import {
  Harnesses,
  HarnessesView,
} from '../../children/shared/actor-harnesses/index.ts';
import {
  harnessesPropsOf,
  keysOf,
  SettingsShape,
} from './logic/shared/index.ts';
import { Body } from './view/index.ts';

export const Settings = SettingsShape.build({
  data: { instances: PluginUi.readInstances(CodePlugin) },
  children: {
    harnesses: Actor.child(Harnesses, {
      each: keysOf,
      input: (_, key) => ({ key }),
      props: harnessesPropsOf,
    }),
  },
});

export const SettingsView = View.make(Settings, (self) => (
  <Body
    {...self}
    computers={self.children.harnesses.map((each) => (
      <HarnessesView key={each.key} instance={each} />
    ))}
  />
));
