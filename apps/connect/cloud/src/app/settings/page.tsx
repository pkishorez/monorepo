import { Actor } from '@kestack/kabuki';
import { View } from '@kestack/kabuki/react';
import { SettingsPage } from '../logic/shared/index.ts';
import {
  Settings,
  SettingsNestedView as SectionsView,
  SettingsView,
} from './actor-settings/index.ts';

export const SettingsPageLive = SettingsPage.build({
  children: {
    settings: Actor.child(Settings, {
      props: ({ props }) => ({ section: props.params.section }),
    }),
  },
});

export const SettingsPageView = View.make(SettingsPageLive, ({ children }) => (
  <SettingsView instance={children.settings} />
));

export const SettingsNestedView = View.make(
  SettingsPageLive,
  ({ children }) => <SectionsView instance={children.settings} />,
);
