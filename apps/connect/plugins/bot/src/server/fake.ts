import { serve } from './serve.ts';
import { AgentFake } from './services/agent/fake/index.ts';

export { AgentFake as fakeAgent } from './services/agent/fake/index.ts';

export const fakeServer = serve(AgentFake);
