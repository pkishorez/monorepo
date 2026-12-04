import { PluginUi } from '@kestack/connect-plugin/ui';
import { BoardPlugin } from '@kestack/connect-plugin-board/api';
import { Board, BoardShape, BoardView } from './actor-board/index.ts';

export default PluginUi.define(
  BoardPlugin,
  PluginUi.tree(BoardPlugin, {
    page: BoardShape,
    live: Board,
    View: BoardView,
  }),
);
