import { View } from '@kestack/kabuki/react';
import { WebPlatformLive } from '../../../shared/index.ts';
import { DocView } from './doc.tsx';
import { Landing } from './landing/landing.tsx';

/** web-platform's place: the landing page when the URL ends here, or a docs page. */
export const WebPlatformView = View.make(WebPlatformLive, (self) => {
  const { Doc: doc } = self.children;
  if (!doc) return <Landing />;
  return <DocView instance={doc} />;
});
