import { Plugin } from '@kestack/connect-plugin';
import { fakeAgent } from './chats/agent/fake.ts';
import { serveChats } from './chats/index.ts';
import { BotPlugin } from './plugin.ts';

export { fakeAgent } from './chats/agent/fake.ts';

export const fakeServer = Plugin.server(BotPlugin, serveChats(fakeAgent));
