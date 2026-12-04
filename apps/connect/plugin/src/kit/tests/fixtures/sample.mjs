import { register } from 'tsx/esm/api';

register();
const { serve } = await import('../../node.ts');
const { sampleServer } = await import('./sample.ts');
serve(sampleServer);
