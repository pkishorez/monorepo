import { Plugin } from '@kestack/connect-plugin';
import { claudeAgent } from './chats/agent/claude.ts';
import { serveChats } from './chats/index.ts';
import { BotPlugin } from './plugin.ts';

export default Plugin.server(BotPlugin, serveChats(claudeAgent));
