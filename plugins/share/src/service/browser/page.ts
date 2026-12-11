import { WebPlugin } from '@capacitor/core';
import type { ShareOptions, SharePlugin } from '../../contract/index.ts';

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
