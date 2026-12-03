import { PluginUi } from '@kestack/connect-plugin/ui';
import { BoardPlugin } from '../plugin.ts';
import { App } from './app.tsx';

export default PluginUi.define(BoardPlugin, { Page: App });
