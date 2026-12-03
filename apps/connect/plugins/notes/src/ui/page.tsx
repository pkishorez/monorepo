import { PluginUi } from '@kestack/connect-plugin/ui';
import { NotesPlugin } from '../plugin.ts';
import { App } from './app.tsx';

export default PluginUi.define(NotesPlugin, { Page: App });
