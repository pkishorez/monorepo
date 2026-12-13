import { Example, ExampleLive } from './example.ts';
import { Page } from '@kestack/kabuki/routing';
import { about, packageOf } from '../shared/content/index.ts';
import { WebPlatformDoc, WebPlatformDocLive } from './doc.ts';

export const WebPlatform = Page.define({
  path: '/web-platform',
  metadata: about(
    '/web-platform',
    'web-platform',
    packageOf('web-platform').pitch,
  ),
  pages: { Doc: WebPlatformDoc, Example },
});

export const WebPlatformLive = WebPlatform.build({
  pages: { Doc: WebPlatformDocLive, Example: ExampleLive },
});
