import { Layer } from 'effect';
import {
  Plugin,
  type PluginCannotRun,
  type PluginHost,
} from '@kestack/connect/plugin';
import { BotPlugin } from './rpc/contract/index.js';
import { botHandlers } from './rpc/bot/real/index.js';
import type { Agent } from './services/agent/contract/index.js';
import { mcpsLive } from './services/mcps/real/index.js';
import { sessionsLive } from './services/sessions/real/index.js';

export const botServer = (
  agent: Layer.Layer<Agent, PluginCannotRun, PluginHost>,
) =>
  Plugin.server(BotPlugin, {
    services: sessionsLive.pipe(
      Layer.provideMerge(Layer.mergeAll(mcpsLive, agent)),
    ),
    api: botHandlers,
  });
