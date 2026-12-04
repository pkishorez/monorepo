import { serve } from './serve.ts';
import { agent, AgentFake } from './services/agent/fake/index.ts';

export { AgentFake as fakeAgent } from './services/agent/fake/index.ts';

export const fakes = [agent] as const;

export const fakeServerOver = serve;

export const fakeServer = serve(AgentFake);
