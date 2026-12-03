import { PluginUi } from '@kestack/connect-plugin/ui';
import { HabitsPlugin } from '@kestack/connect-plugin-habits/api';
import { Habits, HabitsShape, HabitsView } from './actor-habits/index.ts';

export default PluginUi.define(
  HabitsPlugin,
  PluginUi.tree(HabitsPlugin, {
    page: HabitsShape,
    live: Habits,
    View: HabitsView,
  }),
);
