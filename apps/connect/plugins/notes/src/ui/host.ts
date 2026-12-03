import { PluginUi } from '@kestack/connect-plugin/ui';
import { NotesPlugin } from '../plugin.ts';

export const { useHost, useLive } = PluginUi.hooks(NotesPlugin);
