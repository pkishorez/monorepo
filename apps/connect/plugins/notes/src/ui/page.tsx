import { PluginUi } from '@kestack/connect-plugin/ui';
import { NotesPlugin } from '@kestack/connect-plugin-notes/api';
import { Notes, NotesShape, NotesView } from './actor-notes/index.ts';

export default PluginUi.define(
  NotesPlugin,
  PluginUi.tree(NotesPlugin, {
    page: NotesShape,
    live: Notes,
    View: NotesView,
  }),
);
