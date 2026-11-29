import { Page } from '@kestack/kabuki/routing';
import { about, packageOf } from '../../content/index.ts';
import { WebPlatformDoc, WebPlatformDocLive } from './doc.ts';

/** web-platform: its landing page when the URL ends here, or a docs page under it. */
export const WebPlatform = Page.define({
  path: '/web-platform',
  metadata: about(
    '/web-platform',
    'web-platform',
    packageOf('web-platform').pitch,
  ),
  pages: { Doc: WebPlatformDoc },
});

export const WebPlatformLive = WebPlatform.build({
  pages: { Doc: WebPlatformDocLive },
});
