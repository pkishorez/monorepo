import type { BrowserKind } from '../../../../rpc/workbench/contract/index.js';
import { chrome } from './chrome.js';
import type { Kind } from './kind.js';
import { safari } from './safari.js';

export const KINDS: Readonly<Record<BrowserKind, Kind>> = {
  Chrome: chrome,
  Safari: safari,
};
