export { WebUpdate } from './service.ts';
export { Checked, UpdateError, UpdateStatus } from './updates.ts';
export { webUpdateOverNative } from './native.ts';
export { webUpdateOverPwa } from './web.ts';

export type {
  Version,
  VersionFile,
  WebUpdateAvailable,
  WebUpdateService,
  WebUpdateUnavailable,
} from './updates.ts';
