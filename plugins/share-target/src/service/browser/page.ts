import { WebPlugin } from '@capacitor/core';
import type { Received, ShareTargetPlugin } from '../../contract/index.ts';

/**
 * The plugin in a browser, where no other app can share to the page. It
 * holds nothing; the service never offers it there.
 */
export class ShareTargetWeb extends WebPlugin implements ShareTargetPlugin {
  async waiting(): Promise<{ shares: Received[] }> {
    return { shares: [] };
  }

  async taken(): Promise<void> {}
}
