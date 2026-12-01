import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { SettingsPage } from '../logic/shared/index.ts';
import { Settings, SettingsView } from './actor-settings/index.ts';

export const SettingsPageLive = SettingsPage.build({
  children: { settings: Actor.child(Settings, {}) },
});

export const SettingsPageView = View.make(SettingsPageLive, ({ children }) => (
  <SettingsView instance={children.settings} />
));
