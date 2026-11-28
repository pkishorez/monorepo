import { serve } from '@kestack/connect/plugin/node';
import { botServer } from './index.js';
import { agentLive } from './services/agent/real/index.js';

serve(botServer(agentLive));
