import { Actor } from '@kestack/kabuki';
import { ConnectUiHost, PluginUi } from '@kestack/connect-plugin/ui';

export const SettingsShape = Actor.define('Settings', {
  description:
    'The code Plugin’s settings: every Computer that runs it, each with its harness cards.',
  requires: [ConnectUiHost],
  data: { instances: PluginUi.instances },
});
