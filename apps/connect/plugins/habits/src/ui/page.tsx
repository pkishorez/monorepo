import { PluginUi } from '@kestack/connect-plugin/ui';
import { HabitsPlugin } from '../plugin.ts';
import { App } from './app.tsx';

export default PluginUi.define(HabitsPlugin, { Page: App });
