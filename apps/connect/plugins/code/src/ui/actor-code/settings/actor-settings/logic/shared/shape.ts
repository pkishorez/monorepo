import { Actor } from '@kestack/kabuki';
import { PluginLinks, PluginUi } from '@kestack/connect/plugin/ui';

export const SettingsShape = Actor.define('Settings', {
  description:
    'The code Plugin’s settings: every Computer that runs it, each with its harness cards.',
  requires: [PluginLinks],
  data: { instances: PluginUi.instances },
});
