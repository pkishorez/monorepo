import type { Layer } from 'effect';
import type { Port } from '@kestack/rpc-toolkit/rpc/message-port';
import type { Host } from '../contract/index.js';
import { framedHost } from './framed.js';
import { standaloneHost } from './standalone.js';

export { framedHost } from './framed.js';
export { refusingAgent, standaloneHost } from './standalone.js';

export const hostLayer = (
  options: {
    readonly port?: Port | undefined;
    readonly onReady?: (() => void) | undefined;
  } = {},
): Layer.Layer<Host> =>
  options.port !== undefined
    ? framedHost(options.port)
    : standaloneHost(options.onReady);
