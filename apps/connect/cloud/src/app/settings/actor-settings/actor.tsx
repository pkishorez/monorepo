import { View } from '@kestack/kabuki/react';
import { readSaved } from '../../logic/shared/index.ts';
import { data, init, SettingsShape, updates } from './logic/index.ts';
import { Body, Sections } from './view/index.ts';

export const Settings = SettingsShape.build({
  init,
  on: updates,
  data: { saved: readSaved, storage: data.storage },
});

export const SettingsView = View.make(Settings, (self) => <Body {...self} />);

export const SettingsNestedView = View.make(Settings, (self) => (
  <Sections {...self} />
));
