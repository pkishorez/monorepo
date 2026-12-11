import { Plugin } from '@kestack/connect-plugin';
import {
  answer,
  apps,
  messages,
  removeBot,
  runBot,
  saveBot,
  sendMessage,
  setFavourites,
  status,
  stopSession,
  watchApprovals,
  watchBots,
  watchSessions,
} from './actions.ts';
import { botTable } from './tables.ts';

export const BotPlugin = Plugin.define({
  name: 'bot',
  title: 'Bot',
  about:
    'Bots you make, each with its own instructions, the apps it may use and an optional schedule, run by Claude on your Computers. It asks you before it removes or overwrites anything.',
  minCli: '0.0.6',
  runs: ['process'],
  reach: 'all',
  takesLinks: true,
  tables: [botTable],
  actions: [
    saveBot,
    removeBot,
    runBot,
    sendMessage,
    stopSession,
    answer,
    setFavourites,
    status,
    apps,
    watchBots,
    watchSessions,
    watchApprovals,
    messages,
  ],
});
