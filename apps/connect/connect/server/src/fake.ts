import manifest from '../package.json' with { type: 'json' };

export const VERSION = manifest.version;
export { relayForwardingLayer } from './services/forwarding/fake/index.ts';
