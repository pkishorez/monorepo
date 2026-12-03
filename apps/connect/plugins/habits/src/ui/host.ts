import { PluginUi } from '@kestack/connect-plugin/ui';
import { HabitsPlugin } from '../plugin.ts';

export const { useHost, useLive } = PluginUi.hooks(HabitsPlugin);
