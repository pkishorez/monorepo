import { PluginUi } from '@kestack/connect-plugin/ui';
import { BoardPlugin } from '../plugin.ts';

export const { useHost, useLive } = PluginUi.hooks(BoardPlugin);
