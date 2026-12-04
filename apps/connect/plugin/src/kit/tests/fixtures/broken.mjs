import { register } from 'tsx/esm/api';

register();
const { serve } = await import('../../node.ts');
const { brokenServer } = await import('./sample.ts');
serve(brokenServer);
