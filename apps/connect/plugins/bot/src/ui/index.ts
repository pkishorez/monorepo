import { MessageSquareIcon } from 'lucide-react';
import { PluginUi } from '@kestack/connect/plugin/ui';
import { BotPlugin } from '@kestack/connect-plugin-bot/api';
import {
  Bot,
  BotNestedView,
  BotReplica,
  BotShape,
  BotView,
} from './actor-bot/index.ts';

export default PluginUi.make(BotPlugin, {
  title: 'Bot',
  icon: MessageSquareIcon,
  page: BotShape,
  live: Bot,
  replicas: [BotReplica],
  View: BotView,
  Nested: BotNestedView,
});
