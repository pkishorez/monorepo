import { Plugin } from '@kestack/connect-plugin/ui';
import { BotPlugin } from '../plugin.ts';
import { BotReplica, BotsView } from './actor-bots/index.ts';

export default Plugin.ui(BotPlugin, BotsView, {
  shows: 'all',
  replicas: [BotReplica],
});
