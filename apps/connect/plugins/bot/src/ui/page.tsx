import { PluginUi } from '@kestack/connect-plugin/ui';
import { BotPlugin } from '@kestack/connect-plugin-bot/api';
import { Bot, BotNestedView, BotShape, BotView } from './actor-bot/index.ts';

export default PluginUi.define(
  BotPlugin,
  PluginUi.tree(BotPlugin, {
    page: BotShape,
    live: Bot,
    View: BotView,
    Nested: BotNestedView,
  }),
);
