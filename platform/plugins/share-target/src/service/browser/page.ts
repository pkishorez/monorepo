import { WebPlugin } from '@capacitor/core';
import type { Received, ShareTargetPlugin } from '../../contract/index.ts';

export class ShareTargetWeb extends WebPlugin implements ShareTargetPlugin {
  async waiting(): Promise<{ shares: Received[] }> {
    return { shares: [] };
  }

  async taken(): Promise<void> {}
}
