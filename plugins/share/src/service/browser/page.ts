import { WebPlugin } from '@capacitor/core';
import type { ShareOptions, SharePlugin } from '../../contract/index.ts';

/**
 * The Share plugin in a browser: the Web Share API, which Safari, Chrome
 * on Android, ChromeOS and Windows, and Edge have, and Firefox and Chrome
 * on Linux do not. The service offers copying where it is missing.
 */

/** Whether the browser has a share sheet. */
export const canShareHere = (): boolean =>
  typeof navigator !== 'undefined' && typeof navigator.share === 'function';

export class ShareWeb extends WebPlugin implements SharePlugin {
  async canShare() {
    return { value: canShareHere() };
  }

  async share({ title, text, url }: ShareOptions) {
    await navigator.share({
      ...(title === undefined ? {} : { title }),
      ...(text === undefined ? {} : { text }),
      ...(url === undefined ? {} : { url }),
    });
    return {};
  }
}
