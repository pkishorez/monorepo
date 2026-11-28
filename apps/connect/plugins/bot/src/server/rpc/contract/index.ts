import { Plugin } from '@kestack/connect/plugin';
import { BotApi } from '../bot/contract/index.js';

export const BotPlugin = Plugin.contract({
  name: 'bot',
  about:
    'Chats with Claude Code on one Computer, which may use the MCPs of the Plugins on every Computer you pick for the chat.',
  api: BotApi,
  mcp: false,
  ui: true,
});
